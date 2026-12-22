import { eq } from "drizzle-orm";
import type { Actor } from "@/authorization/actor";
import { requireTrainer } from "@/authorization/policies";
import type { DbOrTx } from "@/db/client";
import { exercises } from "@/db/schema";
import { AppError } from "@/shared/errors/app-error";
import type { AppDeps } from "@/shared/deps";
import {
  muscleGroupLabels,
  type ExerciseAuthorizationView,
  type ExerciseInput,
  type ExerciseView,
  type MuscleGroup,
} from "@/shared/contracts/exercises";
import { logger } from "@/shared/logging/logger";
import {
  findActiveGrant,
  findExercise,
  findTrainerByUsername,
  insertExercise,
  insertGrant,
  listActiveGrants,
  listVisibleExercises,
  revokeGrant,
  updateExerciseRow,
  type ExerciseRecord,
} from "@/modules/exercises/repository";
import { findTrainer } from "@/modules/relationships/repository";

/**
 * Biblioteca de exercícios (REQUISITOS §8).
 *
 * - Central: sem dono, visível a todos os personais, alterada só pelo
 *   procedimento operacional (`npm run ops:biblioteca-central`).
 * - Particular: pertence ao personal criador. Outro personal só usa se o dono
 *   autorizar (REQUISITOS §8.2). Só o dono edita e arquiva.
 * - "Excluir" arquiva. Treinos já criados mantêm a referência (REQUISITOS §9.2).
 *
 * Quando o recurso existe mas o ator não pode editá-lo, a resposta é FORBIDDEN.
 * Quando o ator não tem sequer visibilidade, é NOT_FOUND.
 */

type Scope = "central" | "private";

function toView(row: ExerciseRecord, trainerId: string): ExerciseView {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    muscleGroup: row.muscleGroup,
    muscleGroupLabel: muscleGroupLabels[row.muscleGroup],
    scope: row.scope,
    ownerTrainerId: row.ownerTrainerId,
    canEdit: row.scope === "private" && row.ownerTrainerId === trainerId && row.archivedAt === null,
    defaultSets: row.defaultSets,
    defaultReps: row.defaultReps,
    defaultRestSeconds: row.defaultRestSeconds,
    defaultLoadKg: row.defaultLoadKg === null ? null : Number(row.defaultLoadKg),
    imageUrl: row.imageUrl,
    videoUrl: row.videoUrl,
    isDemo: row.isDemo,
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
  };
}

/** Busca o exercício somente se o personal puder vê-lo; caso contrário, NOT_FOUND. */
async function loadVisible(db: DbOrTx, trainerId: string, id: string): Promise<ExerciseRecord> {
  const exercise = await findExercise(db, id);
  if (!exercise) throw new AppError("NOT_FOUND", "Exercício não encontrado.");

  if (exercise.scope === "central" || exercise.ownerTrainerId === trainerId) {
    return exercise;
  }

  const grant = await findActiveGrant(db, id, trainerId);
  if (!grant) throw new AppError("NOT_FOUND", "Exercício não encontrado.");
  return exercise;
}

/** Só o dono de um exercício particular ativo pode alterá-lo. */
function assertOwner(
  exercise: ExerciseRecord,
  trainerId: string,
  options: { allowArchived?: boolean } = {},
): void {
  if (exercise.scope === "central") {
    throw new AppError("FORBIDDEN", "A biblioteca central é mantida pela equipe do gVIANAym.");
  }
  if (exercise.ownerTrainerId !== trainerId) {
    throw new AppError("FORBIDDEN", "Só o personal que criou o exercício pode alterá-lo.");
  }
  if (exercise.archivedAt && !options.allowArchived) {
    throw new AppError("CONFLICT", "Este exercício está arquivado.");
  }
}

function toRowValues(input: ExerciseInput) {
  return {
    name: input.name,
    description: input.description,
    muscleGroup: input.muscleGroup,
    defaultSets: input.defaultSets,
    defaultReps: input.defaultReps,
    defaultRestSeconds: input.defaultRestSeconds,
    defaultLoadKg: input.defaultLoadKg === null ? null : String(input.defaultLoadKg),
    imageUrl: input.imageUrl,
    videoUrl: input.videoUrl,
  };
}

export async function listExercises(
  deps: AppDeps,
  actor: Actor,
  filters: { group?: MuscleGroup; scope?: Scope; q?: string },
): Promise<ExerciseView[]> {
  const trainer = await requireTrainer(deps.db, actor);
  const rows = await listVisibleExercises(deps.db, trainer.userId, filters);
  return rows.map((row) => toView(row, trainer.userId));
}

export async function getExercise(deps: AppDeps, actor: Actor, id: string): Promise<ExerciseView> {
  const trainer = await requireTrainer(deps.db, actor);
  return toView(await loadVisible(deps.db, trainer.userId, id), trainer.userId);
}

export async function createPrivateExercise(
  deps: AppDeps,
  actor: Actor,
  input: ExerciseInput,
): Promise<ExerciseView> {
  const trainer = await requireTrainer(deps.db, actor);
  const now = deps.clock();
  const row = await insertExercise(deps.db, {
    ...toRowValues(input),
    scope: "private",
    ownerTrainerId: trainer.userId,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  });
  logger.info({ event: "exercise.created" });
  return toView(row, trainer.userId);
}

export async function updatePrivateExercise(
  deps: AppDeps,
  actor: Actor,
  id: string,
  input: ExerciseInput,
): Promise<ExerciseView> {
  const trainer = await requireTrainer(deps.db, actor);
  const current = await loadVisible(deps.db, trainer.userId, id);
  assertOwner(current, trainer.userId);

  const row = await updateExerciseRow(deps.db, id, {
    ...toRowValues(input),
    updatedAt: deps.clock(),
  });
  if (!row) throw new AppError("NOT_FOUND", "Exercício não encontrado.");
  logger.info({ event: "exercise.updated" });
  return toView(row, trainer.userId);
}

/** Arquiva em vez de excluir: treinos existentes mantêm a referência (REQUISITOS §9.2). */
export async function archivePrivateExercise(
  deps: AppDeps,
  actor: Actor,
  id: string,
): Promise<void> {
  const trainer = await requireTrainer(deps.db, actor);
  const current = await loadVisible(deps.db, trainer.userId, id);
  assertOwner(current, trainer.userId, { allowArchived: true });

  const now = deps.clock();
  await updateExerciseRow(deps.db, id, { archivedAt: now, updatedAt: now });
  logger.info({ event: "exercise.archived" });
}

export async function listAuthorizations(
  deps: AppDeps,
  actor: Actor,
  exerciseId: string,
): Promise<ExerciseAuthorizationView[]> {
  const trainer = await requireTrainer(deps.db, actor);
  const current = await loadVisible(deps.db, trainer.userId, exerciseId);
  assertOwner(current, trainer.userId, { allowArchived: true });

  const rows = await listActiveGrants(deps.db, exerciseId);
  return rows.map((row) => ({
    granteeTrainerId: row.granteeTrainerId,
    granteeName: row.granteeName,
    granteeUsername: row.granteeUsername,
    grantedAt: row.grantedAt.toISOString(),
  }));
}

/** Dono autoriza outro personal habilitado a usar o exercício particular. */
export async function grantAuthorization(
  deps: AppDeps,
  actor: Actor,
  exerciseId: string,
  granteeUsername: string,
): Promise<ExerciseAuthorizationView> {
  const trainer = await requireTrainer(deps.db, actor);
  const current = await loadVisible(deps.db, trainer.userId, exerciseId);
  assertOwner(current, trainer.userId);

  const grantee = await findTrainerByUsername(deps.db, granteeUsername);
  if (!grantee) throw new AppError("NOT_FOUND", "Personal não encontrado.");
  if (grantee.id === trainer.userId) {
    throw new AppError("VALIDATION_ERROR", "Você já é o dono deste exercício.");
  }
  if (!(await findTrainer(deps.db, grantee.id))) {
    throw new AppError("NOT_FOUND", "Personal não encontrado.");
  }
  if (await findActiveGrant(deps.db, exerciseId, grantee.id)) {
    throw new AppError("CONFLICT", "Este personal já tem autorização para o exercício.");
  }

  const now = deps.clock();
  await insertGrant(deps.db, { exerciseId, granteeTrainerId: grantee.id, now });
  logger.info({ event: "exercise.authorization_granted" });

  return {
    granteeTrainerId: grantee.id,
    granteeName: grantee.fullName,
    granteeUsername: grantee.username,
    grantedAt: now.toISOString(),
  };
}

/** Dono retira a autorização. Treinos já criados com o exercício continuam íntegros. */
export async function revokeAuthorization(
  deps: AppDeps,
  actor: Actor,
  exerciseId: string,
  granteeTrainerId: string,
): Promise<void> {
  const trainer = await requireTrainer(deps.db, actor);
  const current = await loadVisible(deps.db, trainer.userId, exerciseId);
  assertOwner(current, trainer.userId);

  const revoked = await revokeGrant(deps.db, exerciseId, granteeTrainerId, deps.clock());
  if (!revoked) throw new AppError("NOT_FOUND", "Autorização não encontrada.");
  logger.info({ event: "exercise.authorization_revoked" });
}

/**
 * Inclusão na biblioteca central pelo procedimento operacional. Não há rota
 * pública. Exige o papel de operador, que é a posse do script e do banco.
 */
export async function addCentralExercise(
  db: DbOrTx,
  input: ExerciseInput,
  options: { isDemo: boolean; now: Date },
): Promise<ExerciseRecord> {
  return insertExercise(db, {
    ...toRowValues(input),
    scope: "central",
    ownerTrainerId: null,
    isDemo: options.isDemo,
    createdAt: options.now,
    updatedAt: options.now,
  });
}

/** Exercícios centrais já existentes com o mesmo nome (evita duplicar na carga). */
export async function centralExerciseNames(db: DbOrTx): Promise<Set<string>> {
  const rows = await db
    .select({ name: exercises.name })
    .from(exercises)
    .where(eq(exercises.scope, "central"));
  return new Set(rows.map((row) => row.name.toLowerCase()));
}
