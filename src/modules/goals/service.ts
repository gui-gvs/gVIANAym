import type { Actor } from "@/authorization/actor";
import { requireAuthenticated } from "@/authorization/actor";
import { assertTrainerCanAccessStudent, requireTrainer } from "@/authorization/policies";
import type { DbOrTx } from "@/db/client";
import { findActiveRelationship, findUserPublicName } from "@/modules/relationships/repository";
import {
  findGoal,
  insertGoal,
  listGoalsOfStudent,
  listGoalsVisibleToTrainer,
  updateGoalRow,
  type GoalRecord,
} from "@/modules/goals/repository";
import type { AppDeps } from "@/shared/deps";
import type {
  GoalUpdateInput,
  GoalView,
  PersonalGoalInput,
  TrainerGoalInput,
} from "@/shared/contracts/goals";
import { AppError } from "@/shared/errors/app-error";

/**
 * Metas (REQUISITOS §13, §18).
 *
 * - Meta pessoal: criada e alterada só pelo aluno dono. Fica visível ao
 *   personal apenas quando `sharedWithTrainers` for verdadeiro e houver vínculo ativo.
 * - Meta do personal: criada pelo personal com vínculo ativo. O personal que
 *   criou altera tudo; os demais personais do aluno só leem. O aluno vê a meta
 *   sempre (é dado dele) e altera progresso e status apenas se for o responsável.
 * - Encerrar o vínculo remove o acesso do personal; o aluno mantém as metas.
 * - Quem não tem relação com a meta recebe NOT_FOUND.
 *
 * Ver ADR-0020.
 */

type Viewer = { userId: string };

function assertDates(startDate: string, dueDate: string): void {
  if (dueDate < startDate) {
    throw new AppError("VALIDATION_ERROR", "O prazo não pode ser anterior à data de início.");
  }
}

async function trainerNameOf(db: DbOrTx, trainerId: string | null): Promise<string | null> {
  if (!trainerId) return null;
  const row = await findUserPublicName(db, trainerId);
  return row?.fullName ?? null;
}

async function toView(db: DbOrTx, row: GoalRecord, viewerId: string): Promise<GoalView> {
  const isStudent = row.studentId === viewerId;
  const isCreatorTrainer = row.kind === "trainer" && row.trainerId === viewerId;

  let canEdit = false;
  let canUpdateProgress = false;
  if (isStudent && row.kind === "personal") {
    canEdit = true;
    canUpdateProgress = true;
  } else if (isStudent && row.kind === "trainer") {
    canUpdateProgress = row.responsible === "student";
  } else if (isCreatorTrainer) {
    canEdit = true;
    canUpdateProgress = true;
  }

  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    description: row.description,
    startDate: row.startDate,
    dueDate: row.dueDate,
    progress: row.progress,
    status: row.status,
    responsible: row.responsible,
    sharedWithTrainers: row.sharedWithTrainers,
    trainerName: await trainerNameOf(db, row.trainerId),
    canEdit,
    canUpdateProgress,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Metas do próprio aluno: pessoais e as que o personal criou para ele. */
export async function listMyGoals(deps: AppDeps, actor: Actor): Promise<GoalView[]> {
  const ator = requireAuthenticated(actor);
  const rows = await listGoalsOfStudent(deps.db, ator.userId);
  return Promise.all(rows.map((row) => toView(deps.db, row, ator.userId)));
}

/** Cria meta pessoal (REQUISITOS §13.1). */
export async function createPersonalGoal(
  deps: AppDeps,
  actor: Actor,
  input: PersonalGoalInput,
): Promise<GoalView> {
  const ator = requireAuthenticated(actor);
  assertDates(input.startDate, input.dueDate);

  const row = await insertGoal(deps.db, {
    studentId: ator.userId,
    createdById: ator.userId,
    kind: "personal",
    trainerId: null,
    responsible: "student",
    name: input.name,
    description: input.description,
    startDate: input.startDate,
    dueDate: input.dueDate,
    progress: 0,
    status: "in_progress",
    sharedWithTrainers: input.sharedWithTrainers,
  });
  return toView(deps.db, row, ator.userId);
}

/** Cria meta do personal para aluno com vínculo ativo (REQUISITOS §13.2). */
export async function createTrainerGoal(
  deps: AppDeps,
  actor: Actor,
  input: TrainerGoalInput,
): Promise<GoalView> {
  const ator = await requireTrainer(deps.db, actor);
  await assertTrainerCanAccessStudent(deps.db, ator.userId, input.studentId);
  assertDates(input.startDate, input.dueDate);

  const row = await insertGoal(deps.db, {
    studentId: input.studentId,
    createdById: ator.userId,
    kind: "trainer",
    trainerId: ator.userId,
    responsible: input.responsible,
    name: input.name,
    description: input.description,
    startDate: input.startDate,
    dueDate: input.dueDate,
    progress: 0,
    status: "in_progress",
    sharedWithTrainers: false,
  });
  return toView(deps.db, row, ator.userId);
}

/** Metas do aluno visíveis ao personal com vínculo ativo. */
export async function listStudentGoalsForTrainer(
  deps: AppDeps,
  actor: Actor,
  studentId: string,
): Promise<GoalView[]> {
  const ator = await requireTrainer(deps.db, actor);
  await assertTrainerCanAccessStudent(deps.db, ator.userId, studentId);
  const rows = await listGoalsVisibleToTrainer(deps.db, ator.userId, studentId);
  return Promise.all(rows.map((row) => toView(deps.db, row, ator.userId)));
}

/** Campos que o aluno pode alterar em uma meta do personal sob sua responsabilidade. */
const STUDENT_PROGRESS_FIELDS = ["progress", "status"] as const;

function assertFieldsAllowed(input: GoalUpdateInput, allowed: readonly string[]): void {
  const forbidden = Object.keys(input).filter((key) => !allowed.includes(key));
  if (forbidden.length > 0) {
    throw new AppError("FORBIDDEN", "Você não pode alterar esses campos desta meta.");
  }
}

/**
 * Atualiza uma meta, aplicando quem pode alterar cada campo. Usada pelo aluno
 * (meta própria ou de progresso sob responsabilidade dele) e pelo personal criador.
 */
export async function updateGoal(
  deps: AppDeps,
  actor: Actor,
  goalId: string,
  input: GoalUpdateInput,
): Promise<GoalView> {
  const ator: Viewer = requireAuthenticated(actor);
  const db = deps.db;
  const row = await findGoal(db, goalId);
  if (!row) throw new AppError("NOT_FOUND", "Meta não encontrada.");

  if (row.studentId === ator.userId) {
    if (row.kind === "personal") {
      // Aluno dono: todos os campos.
    } else if (row.responsible === "student") {
      assertFieldsAllowed(input, STUDENT_PROGRESS_FIELDS);
    } else {
      throw new AppError("FORBIDDEN", "Esta meta está sob responsabilidade do personal.");
    }
  } else if (row.kind === "trainer" && row.trainerId) {
    const relationship = await findActiveRelationship(db, ator.userId, row.studentId);
    if (!relationship) throw new AppError("NOT_FOUND", "Meta não encontrada.");
    if (row.trainerId !== ator.userId) {
      throw new AppError("FORBIDDEN", "Só o personal que criou a meta pode alterá-la.");
    }
  } else {
    throw new AppError("NOT_FOUND", "Meta não encontrada.");
  }

  if (input.sharedWithTrainers !== undefined && row.kind !== "personal") {
    throw new AppError("VALIDATION_ERROR", "Só metas pessoais podem ser compartilhadas.");
  }

  const startDate = input.startDate ?? row.startDate;
  const dueDate = input.dueDate ?? row.dueDate;
  assertDates(startDate, dueDate);

  let progress = input.progress ?? row.progress;
  let status = input.status ?? row.status;
  if (input.status === "achieved" && input.progress === undefined) {
    progress = 100;
  }
  if (input.progress !== undefined && input.status === undefined && row.status === "achieved") {
    if (progress < 100) status = "in_progress";
  }
  if (status === "achieved" && progress !== 100) {
    throw new AppError("VALIDATION_ERROR", "Meta concluída precisa estar com progresso de 100%.");
  }

  const updated = await updateGoalRow(db, row.id, {
    name: input.name ?? row.name,
    description: input.description !== undefined ? input.description : row.description,
    startDate,
    dueDate,
    progress,
    status,
    sharedWithTrainers: input.sharedWithTrainers ?? row.sharedWithTrainers,
    updatedAt: deps.clock(),
  });
  return toView(db, updated, ator.userId);
}
