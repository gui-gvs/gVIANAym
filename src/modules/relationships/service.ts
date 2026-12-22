import { requireAuthenticated, type Actor } from "@/authorization/actor";
import { recordAudit } from "@/modules/audit/service";
import { isBlockedBy, requireTrainer } from "@/authorization/policies";
import type { DbOrTx } from "@/db/client";
import { AppError } from "@/shared/errors/app-error";
import type { AppDeps } from "@/shared/deps";
import { hmacHex } from "@/shared/security/keys";
import type {
  BlockView,
  ConnectionCodeView,
  ConnectionPreviewView,
  StudentTrainerView,
  TrainerStudentView,
} from "@/shared/contracts/relationships";
import { logger } from "@/shared/logging/logger";
import {
  assertLoginAllowed,
  clearLoginFailures,
  recordLoginFailure,
  throttleKey,
} from "@/modules/auth/login-throttle";
import {
  CONNECTION_CODE_TTL_MS,
  MAX_ACTIVE_TRAINERS_PER_STUDENT,
  generateConnectionCode,
  normalizeConnectionCode,
} from "@/modules/relationships/rules";
import {
  countActiveTrainersOfStudent,
  consumeConnectionCode,
  endBlock,
  endRelationshipRow,
  findActiveBlock,
  findActiveRelationship,
  findConnectionCodeByHash,
  findRelationshipById,
  findTrainer,
  findUserPublicName,
  insertBlock,
  insertConnectionCode,
  insertRelationship,
  listActiveBlocksOfTrainer,
  listActiveRelationshipsOfStudent,
  listActiveRelationshipsOfTrainer,
  lockUser,
} from "@/modules/relationships/repository";
import { endMembershipsOfPair } from "@/modules/groups/repository";

/**
 * Vínculos personal-aluno, bloqueios e códigos de conexão (REQUISITOS §6 e §7).
 *
 * Decisões desta implementação (registradas em PROGRESSO.md, seção 6.9):
 * - Bloquear um aluno impede novas conexões e mensagens. Não encerra vínculos
 *   ativos, porque os requisitos não dizem isso. Confirmar.
 * - Tentativas de resgate de código inválido contam no mesmo limite de
 *   tentativas do login (ADR-0013), por aluno, para impedir enumeração.
 */

export type { ConnectionCodeView, ConnectionPreviewView } from "@/shared/contracts/relationships";

/** Mensagem única para qualquer código que não possa ser usado, sem revelar o motivo. */
const CODE_INVALID_MESSAGE = "Código inválido, expirado ou já utilizado.";

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth++) {
    if ((current as { code?: string }).code === "23505") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

function attemptsKey(deps: AppDeps, studentId: string): string {
  return throttleKey(deps.keys, `connect:${studentId}`);
}

function codeHashOf(deps: AppDeps, normalized: string): string {
  return hmacHex(deps.keys.codeHmac, normalized);
}

/**
 * Localiza um código utilizável por este aluno. Devolve `undefined` quando o
 * código não serve, sem indicar o motivo (expirado, usado, bloqueado etc.).
 */
async function resolveUsableCode(db: DbOrTx, deps: AppDeps, studentId: string, rawInput: string) {
  const normalized = normalizeConnectionCode(rawInput);
  if (!normalized) return undefined;

  const code = await findConnectionCodeByHash(db, codeHashOf(deps, normalized));
  if (!code || code.consumedAt || code.expiresAt.getTime() <= deps.clock().getTime()) {
    return undefined;
  }
  if (code.trainerId === studentId) return undefined;

  const trainer = await findTrainer(db, code.trainerId);
  if (!trainer) return undefined;
  if (await isBlockedBy(db, code.trainerId, studentId)) return undefined;

  return { code, trainerId: code.trainerId };
}

/** Personal gera um código de uso único, válido por 24 horas. O código em claro é devolvido uma só vez. */
export async function createConnectionCode(
  deps: AppDeps,
  actor: Actor,
): Promise<ConnectionCodeView> {
  const trainer = await requireTrainer(deps.db, actor);
  const now = deps.clock();
  const expiresAt = new Date(now.getTime() + CONNECTION_CODE_TTL_MS);

  for (let attempt = 0; attempt < 3; attempt++) {
    const formatted = generateConnectionCode();
    const normalized = normalizeConnectionCode(formatted);
    if (!normalized) continue;

    try {
      await insertConnectionCode(deps.db, {
        trainerId: trainer.userId,
        codeHash: codeHashOf(deps, normalized),
        expiresAt,
        now,
      });
      await recordAudit(
        deps.db,
        { actorId: trainer.userId, action: "connection.created", targetType: "connection_code" },
        now,
      );
      return { code: formatted, expiresAt: expiresAt.toISOString() };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }

  throw new AppError("INTERNAL_ERROR", "Não foi possível gerar o código de conexão.");
}

/** Aluno informa o código e vê quem é o personal antes de confirmar (REQUISITOS §6.1, passo 3). */
export async function previewConnection(
  deps: AppDeps,
  actor: Actor,
  rawInput: string,
): Promise<ConnectionPreviewView> {
  const student = requireAuthenticated(actor);
  const now = deps.clock();
  const key = attemptsKey(deps, student.userId);
  await assertLoginAllowed(deps.db, key, now);

  const usable = await resolveUsableCode(deps.db, deps, student.userId, rawInput);
  if (!usable) {
    await recordLoginFailure(deps.db, key, now);
    throw new AppError("CODE_INVALID", CODE_INVALID_MESSAGE);
  }

  if (await findActiveRelationship(deps.db, usable.trainerId, student.userId)) {
    throw new AppError("CONFLICT", "Você já está conectado a este personal.");
  }

  const trainer = await findUserPublicName(deps.db, usable.trainerId);
  if (!trainer) {
    throw new AppError("CODE_INVALID", CODE_INVALID_MESSAGE);
  }

  return {
    trainer: { fullName: trainer.fullName, username: trainer.username },
    codeExpiresAt: usable.code.expiresAt.toISOString(),
  };
}

/**
 * Aluno confirma a conexão. Em uma transação: trava a linha do aluno (limite de
 * dois personais sem corrida), consome o código de forma atômica e cria o vínculo.
 */
export async function confirmConnection(
  deps: AppDeps,
  actor: Actor,
  rawInput: string,
): Promise<StudentTrainerView> {
  const student = requireAuthenticated(actor);
  const now = deps.clock();
  const key = attemptsKey(deps, student.userId);
  await assertLoginAllowed(deps.db, key, now);

  const outcome = await deps.db.transaction(async (tx) => {
    await lockUser(tx, student.userId);

    const usable = await resolveUsableCode(tx, deps, student.userId, rawInput);
    if (!usable) return { ok: false as const };

    if (await findActiveRelationship(tx, usable.trainerId, student.userId)) {
      throw new AppError("CONFLICT", "Você já está conectado a este personal.");
    }

    if (
      (await countActiveTrainersOfStudent(tx, student.userId)) >= MAX_ACTIVE_TRAINERS_PER_STUDENT
    ) {
      throw new AppError(
        "CONFLICT",
        `Você já tem ${MAX_ACTIVE_TRAINERS_PER_STUDENT} personais ativos. Encerre um vínculo para conectar outro.`,
      );
    }

    const consumed = await consumeConnectionCode(tx, usable.code.id, student.userId, now);
    if (!consumed) return { ok: false as const };

    const relationship = await insertRelationship(tx, {
      trainerId: usable.trainerId,
      studentId: student.userId,
      now,
    });
    const trainer = await findUserPublicName(tx, usable.trainerId);
    await recordAudit(
      tx,
      {
        actorId: student.userId,
        action: "connection.confirmed",
        targetType: "relationship",
        targetId: relationship.id,
        metadata: { trainerId: usable.trainerId },
      },
      now,
    );
    return { ok: true as const, relationship, trainer };
  });

  if (!outcome.ok || !outcome.trainer) {
    await recordLoginFailure(deps.db, key, now);
    throw new AppError("CODE_INVALID", CODE_INVALID_MESSAGE);
  }

  await clearLoginFailures(deps.db, key);
  logger.info({ event: "relationship.created" });

  return {
    relationshipId: outcome.relationship.id,
    trainerName: outcome.trainer.fullName,
    trainerUsername: outcome.trainer.username,
    startedAt: outcome.relationship.startedAt.toISOString(),
  };
}

/** Aluno ou personal encerra o vínculo. O histórico é preservado (REQUISITOS §6.2). */
export async function endRelationship(
  deps: AppDeps,
  actor: Actor,
  relationshipId: string,
): Promise<void> {
  const ator = requireAuthenticated(actor);
  const relationship = await findRelationshipById(deps.db, relationshipId);

  if (
    !relationship ||
    (relationship.trainerId !== ator.userId && relationship.studentId !== ator.userId)
  ) {
    throw new AppError("NOT_FOUND", "Vínculo não encontrado.");
  }

  const endedBy = relationship.trainerId === ator.userId ? "trainer" : "student";
  const now = deps.clock();
  const ended = await deps.db.transaction(async (tx) => {
    const closed = await endRelationshipRow(tx, relationship.id, endedBy, now);
    if (closed) {
      // Sem vínculo, o aluno sai dos grupos deste personal (REQUISITOS §18, regra 7).
      await endMembershipsOfPair(tx, relationship.trainerId, relationship.studentId, endedBy, now);
    }
    await recordAudit(
      tx,
      {
        actorId: ator.userId,
        action: "relationship.ended",
        targetType: "relationship",
        targetId: relationship.id,
        metadata: { endedBy },
      },
      now,
    );
    return closed;
  });

  if (!ended) {
    throw new AppError("CONFLICT", "Este vínculo já está encerrado.");
  }

  logger.info({ event: "relationship.ended" });
}

/** Alunos ativos do personal, com indicação de bloqueio. */
export async function listTrainerStudents(
  deps: AppDeps,
  actor: Actor,
): Promise<TrainerStudentView[]> {
  const trainer = await requireTrainer(deps.db, actor);
  const rows = await listActiveRelationshipsOfTrainer(deps.db, trainer.userId);
  const blocked = new Set(
    (await listActiveBlocksOfTrainer(deps.db, trainer.userId)).map((block) => block.studentId),
  );

  return rows.map((row) => ({
    relationshipId: row.relationshipId,
    studentId: row.studentId,
    studentName: row.studentName,
    studentUsername: row.studentUsername,
    startedAt: row.startedAt.toISOString(),
    blocked: blocked.has(row.studentId),
  }));
}

/** Personais ativos do aluno. */
export async function listStudentTrainers(
  deps: AppDeps,
  actor: Actor,
): Promise<StudentTrainerView[]> {
  const student = requireAuthenticated(actor);
  const rows = await listActiveRelationshipsOfStudent(deps.db, student.userId);

  return rows.map((row) => ({
    relationshipId: row.relationshipId,
    trainerName: row.trainerName,
    trainerUsername: row.trainerUsername,
    startedAt: row.startedAt.toISOString(),
  }));
}

/** Personal bloqueia um aluno. Impede novas conexões e mensagens (REQUISITOS §7). */
export async function blockStudent(
  deps: AppDeps,
  actor: Actor,
  studentId: string,
): Promise<BlockView> {
  const trainer = await requireTrainer(deps.db, actor);

  if (studentId === trainer.userId) {
    throw new AppError("VALIDATION_ERROR", "Você não pode bloquear a própria conta.");
  }

  const student = await findUserPublicName(deps.db, studentId);
  if (!student) {
    throw new AppError("NOT_FOUND", "Aluno não encontrado.");
  }

  const now = deps.clock();
  try {
    await deps.db.transaction(async (tx) => {
      if (await findActiveBlock(tx, trainer.userId, studentId)) {
        throw new AppError("CONFLICT", "Este aluno já está bloqueado.");
      }
      await insertBlock(tx, { trainerId: trainer.userId, studentId, now });
      await recordAudit(
        tx,
        {
          actorId: trainer.userId,
          action: "student.blocked",
          targetType: "student",
          targetId: studentId,
        },
        now,
      );
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError("CONFLICT", "Este aluno já está bloqueado.");
    }
    throw error;
  }

  logger.info({ event: "block.created" });
  return {
    studentId,
    studentName: student.fullName,
    studentUsername: student.username,
    blockedAt: now.toISOString(),
  };
}

/** Personal desbloqueia quando quiser (REQUISITOS §7). */
export async function unblockStudent(
  deps: AppDeps,
  actor: Actor,
  studentId: string,
): Promise<void> {
  const trainer = await requireTrainer(deps.db, actor);
  const ended = await endBlock(deps.db, trainer.userId, studentId, deps.clock());
  if (!ended) {
    throw new AppError("NOT_FOUND", "Bloqueio não encontrado.");
  }

  await recordAudit(
    deps.db,
    {
      actorId: trainer.userId,
      action: "student.unblocked",
      targetType: "student",
      targetId: studentId,
    },
    deps.clock(),
  );

  logger.info({ event: "block.removed" });
}

/** Bloqueios ativos do personal. */
export async function listBlocks(deps: AppDeps, actor: Actor): Promise<BlockView[]> {
  const trainer = await requireTrainer(deps.db, actor);
  const rows = await listActiveBlocksOfTrainer(deps.db, trainer.userId);

  return rows.map((row) => ({
    studentId: row.studentId,
    studentName: row.studentName,
    studentUsername: row.studentUsername,
    blockedAt: row.blockedAt.toISOString(),
  }));
}
