import type { Actor } from "@/authorization/actor";
import { recordAudit } from "@/modules/audit/service";
import { requireAuthenticated } from "@/authorization/actor";
import type { DbOrTx } from "@/db/client";
import type { AppDeps } from "@/shared/deps";
import type {
  ReviewInput,
  ReviewReplyInput,
  ReviewUpdateInput,
  ReviewView,
  TrainerReviewsView,
} from "@/shared/contracts/reviews";
import { AppError } from "@/shared/errors/app-error";
import {
  findTrainer,
  findUserPublicName,
  hasEverBeenLinked,
} from "@/modules/relationships/repository";
import {
  findReview,
  findReviewOfPair,
  insertReview,
  listPublicReviews,
  updateReviewRow,
  type ReviewRecord,
} from "@/modules/reviews/repository";

/**
 * Avaliações de personais (REQUISITOS §16, §18). Ver ADR-0022.
 *
 * - Pode avaliar o aluno que teve vínculo com o personal, ativo ou já encerrado.
 *   (Regra aprovada pelo responsável em 2026-12-21.)
 * - Uma avaliação por par aluno-personal. Para mudar, edita-se a existente.
 *   Remover não libera o par: a remoção é lógica.
 * - Só o autor edita ou remove a própria avaliação. Só o personal avaliado responde.
 * - As avaliações são públicas: o nome do aluno aparece como iniciais.
 * - Moderação e denúncia ainda não definidas (pendência).
 */

function initialsOf(fullName: string | null | undefined): string {
  if (!fullName) return "?";
  return fullName
    .trim()
    .split(/\s+/)
    .map((word) => word[0]?.toUpperCase())
    .filter((letter): letter is string => Boolean(letter))
    .map((letter) => `${letter}.`)
    .join(" ");
}

async function toView(db: DbOrTx, row: ReviewRecord, viewerId: string): Promise<ReviewView> {
  const reviewer = await findUserPublicName(db, row.studentId);
  return {
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    reviewerInitials: initialsOf(reviewer?.fullName),
    mine: row.studentId === viewerId,
    reply:
      row.replyBody && row.repliedAt
        ? { body: row.replyBody, repliedAt: row.repliedAt.toISOString() }
        : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Avaliações públicas de um personal, com resumo. Qualquer usuário autenticado pode ler. */
export async function getTrainerReviews(
  deps: AppDeps,
  actor: Actor,
  trainerId: string,
): Promise<TrainerReviewsView> {
  const viewer = requireAuthenticated(actor);
  const db = deps.db;
  const trainer = await findTrainer(db, trainerId);
  if (!trainer) throw new AppError("NOT_FOUND", "Personal não encontrado.");

  const rows = await listPublicReviews(db, trainerId);
  const reviews = await Promise.all(rows.map((row) => toView(db, row, viewer.userId)));
  const average =
    rows.length === 0
      ? null
      : Math.round((rows.reduce((sum, row) => sum + row.rating, 0) / rows.length) * 10) / 10;

  const isTrainer = viewer.userId === trainerId;
  const existing = isTrainer ? undefined : await findReviewOfPair(db, trainerId, viewer.userId);
  const canReview =
    !isTrainer && existing === undefined && (await hasEverBeenLinked(db, trainerId, viewer.userId));

  const trainerName = await findUserPublicName(db, trainerId);
  return {
    trainerId,
    trainerName: trainerName?.fullName ?? null,
    summary: { average, count: rows.length },
    canReview,
    isTrainer,
    reviews,
  };
}

/** Aluno cria a avaliação do personal (uma por par). */
export async function createReview(
  deps: AppDeps,
  actor: Actor,
  trainerId: string,
  input: ReviewInput,
): Promise<ReviewView> {
  const ator = requireAuthenticated(actor);
  const db = deps.db;
  if (trainerId === ator.userId) {
    throw new AppError("FORBIDDEN", "Você não pode avaliar a si mesmo.");
  }
  if (!(await findTrainer(db, trainerId))) {
    throw new AppError("NOT_FOUND", "Personal não encontrado.");
  }
  if (!(await hasEverBeenLinked(db, trainerId, ator.userId))) {
    throw new AppError(
      "FORBIDDEN",
      "Só alunos que tiveram vínculo com o personal podem avaliá-lo.",
    );
  }
  if (await findReviewOfPair(db, trainerId, ator.userId)) {
    throw new AppError("CONFLICT", "Você já avaliou este personal. Edite a sua avaliação.");
  }

  const now = deps.clock();
  const row = await insertReview(db, {
    trainerId,
    studentId: ator.userId,
    rating: input.rating,
    comment: input.comment,
    createdAt: now,
    updatedAt: now,
  });
  return toView(db, row, ator.userId);
}

/** Carrega a avaliação visível ao autor (não removida). Outros recebem NOT_FOUND. */
async function loadOwnReview(
  db: DbOrTx,
  studentId: string,
  reviewId: string,
): Promise<ReviewRecord> {
  const row = await findReview(db, reviewId);
  if (!row || row.studentId !== studentId || row.removedAt !== null) {
    throw new AppError("NOT_FOUND", "Avaliação não encontrada.");
  }
  return row;
}

/** Aluno altera a própria avaliação. */
export async function updateReview(
  deps: AppDeps,
  actor: Actor,
  reviewId: string,
  input: ReviewUpdateInput,
): Promise<ReviewView> {
  const ator = requireAuthenticated(actor);
  await loadOwnReview(deps.db, ator.userId, reviewId);
  const row = await updateReviewRow(deps.db, reviewId, { ...input, updatedAt: deps.clock() });
  return toView(deps.db, row, ator.userId);
}

/** Aluno remove a própria avaliação (remoção lógica; o par continua ocupado). */
export async function removeReview(deps: AppDeps, actor: Actor, reviewId: string): Promise<void> {
  const ator = requireAuthenticated(actor);
  await loadOwnReview(deps.db, ator.userId, reviewId);
  await updateReviewRow(deps.db, reviewId, { removedAt: deps.clock(), updatedAt: deps.clock() });
  await recordAudit(
    deps.db,
    { actorId: ator.userId, action: "review.removed", targetType: "review", targetId: reviewId },
    deps.clock(),
  );
}

/** Personal responde publicamente à avaliação recebida. */
export async function replyToReview(
  deps: AppDeps,
  actor: Actor,
  reviewId: string,
  input: ReviewReplyInput,
): Promise<ReviewView> {
  const ator = requireAuthenticated(actor);
  const db = deps.db;
  const row = await findReview(db, reviewId);
  if (!row || row.trainerId !== ator.userId || row.removedAt !== null) {
    throw new AppError("NOT_FOUND", "Avaliação não encontrada.");
  }
  const now = deps.clock();
  const updated = await updateReviewRow(db, reviewId, {
    replyBody: input.body,
    repliedAt: now,
    updatedAt: now,
  });
  return toView(db, updated, ator.userId);
}
