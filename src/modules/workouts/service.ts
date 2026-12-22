import { requireAuthenticated, type Actor } from "@/authorization/actor";
import {
  assertTrainerCanAccessStudent,
  isBlockedBy,
  requireTrainer,
} from "@/authorization/policies";
import type { DbOrTx } from "@/db/client";
import { AppError } from "@/shared/errors/app-error";
import type { AppDeps } from "@/shared/deps";
import { logger } from "@/shared/logging/logger";
import type {
  AssignWorkoutInput,
  AssignmentView,
  WorkoutInput,
  WorkoutItemView,
  WorkoutView,
} from "@/shared/contracts/workouts";
import { findExercise, visibleToTrainer } from "@/modules/exercises/repository";
import { findUserPublicName, lockUser } from "@/modules/relationships/repository";
import {
  copyItemsToAssignment,
  findWorkoutOwned,
  hasInProgressAssignment,
  insertAssignment,
  insertWorkout,
  listAssignmentItems,
  listAssignmentsOfStudent,
  listAssignmentsOfTrainer,
  listWorkoutItems,
  listWorkoutsOfTrainer,
  replaceWorkoutItems,
  updateWorkoutRow,
  workoutNamesOfTrainer,
  type AssignmentRow,
  type ItemRow,
  type NewItem,
  type WorkoutRecord,
} from "@/modules/workouts/repository";
import { exercises } from "@/db/schema";
import { and, eq } from "drizzle-orm";

/**
 * Treinos e atribuições (REQUISITOS §9, §10.1, §18).
 *
 * - O treino é um modelo editável, visível apenas a seu autor. Outro personal
 *   recebe NOT_FOUND (não revelar que existe).
 * - Editar substitui os exercícios do modelo. Não há histórico do modelo;
 *   quem preserva o conteúdo entregue é a atribuição (ADR-0017).
 * - Atribuir copia o modelo inteiro para a atribuição. Alterações posteriores
 *   no modelo não tocam atribuições existentes (decisão do responsável).
 * - Não é possível editar ou arquivar enquanto houver execução em andamento.
 * - Duplicar usa "<nome> clone N", com N sem reutilizar números ocupados.
 */

/** Data de hoje no calendário do Brasil (America/Sao_Paulo, ADR-0017). */
export const TIME_ZONE = "America/Sao_Paulo";
export const FLEXIBLE_WINDOW_DAYS = 7;

export function todayInTimeZone(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function addDays(isoDay: string, days: number): string {
  const date = new Date(`${isoDay}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function itemView(row: ItemRow): WorkoutItemView {
  return {
    id: row.id,
    position: row.position,
    exerciseId: row.exerciseId,
    exerciseName: row.exerciseName,
    muscleGroup: row.muscleGroup,
    sets: row.sets,
    reps: row.reps,
    restSeconds: row.restSeconds,
    loadKg: row.loadKg === null ? null : Number(row.loadKg),
    notes: row.notes,
  };
}

function workoutView(row: WorkoutRecord, items: ItemRow[]): WorkoutView {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    status: row.status,
    items: items.filter((item) => item.workoutId === row.id).map(itemView),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Garante que cada exercício existe, é visível ao personal e não está arquivado. */
async function resolveItems(
  db: DbOrTx,
  trainerId: string,
  input: WorkoutInput,
): Promise<NewItem[]> {
  const resolved: NewItem[] = [];
  for (const item of input.items) {
    const exercise = await findExercise(db, item.exerciseId);
    if (!exercise) throw new AppError("NOT_FOUND", "Exercício não encontrado.");

    const [visible] = await db
      .select({ id: exercises.id })
      .from(exercises)
      .where(and(eq(exercises.id, item.exerciseId), visibleToTrainer(trainerId)))
      .limit(1);
    if (!visible) throw new AppError("NOT_FOUND", "Exercício não encontrado.");
    if (exercise.archivedAt) {
      throw new AppError("CONFLICT", `O exercício "${exercise.name}" está arquivado.`);
    }

    resolved.push({
      exerciseId: exercise.id,
      sets: item.sets,
      reps: item.reps,
      restSeconds: item.restSeconds,
      loadKg: item.loadKg,
      notes: item.notes,
    });
  }
  return resolved;
}

async function loadOwned(db: DbOrTx, trainerId: string, workoutId: string): Promise<WorkoutRecord> {
  const workout = await findWorkoutOwned(db, workoutId, trainerId);
  if (!workout) throw new AppError("NOT_FOUND", "Treino não encontrado.");
  return workout;
}

async function viewsFor(db: DbOrTx, rows: WorkoutRecord[]): Promise<WorkoutView[]> {
  const items = await listWorkoutItems(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => workoutView(row, items));
}

export async function listWorkouts(
  deps: AppDeps,
  actor: Actor,
  status?: "active" | "archived",
): Promise<WorkoutView[]> {
  const trainer = await requireTrainer(deps.db, actor);
  return viewsFor(deps.db, await listWorkoutsOfTrainer(deps.db, trainer.userId, status));
}

export async function getWorkout(deps: AppDeps, actor: Actor, id: string): Promise<WorkoutView> {
  const trainer = await requireTrainer(deps.db, actor);
  const workout = await loadOwned(deps.db, trainer.userId, id);
  return (await viewsFor(deps.db, [workout]))[0]!;
}

export async function createWorkout(
  deps: AppDeps,
  actor: Actor,
  input: WorkoutInput,
): Promise<WorkoutView> {
  const trainer = await requireTrainer(deps.db, actor);
  const now = deps.clock();
  return deps.db.transaction(async (tx) => {
    const items = await resolveItems(tx, trainer.userId, input);
    const workout = await insertWorkout(tx, {
      trainerId: trainer.userId,
      name: input.name,
      description: input.description,
      now,
    });
    await replaceWorkoutItems(tx, workout.id, items);
    logger.info({ event: "workout.created" });
    return (await viewsFor(tx, [workout]))[0]!;
  });
}

export async function updateWorkout(
  deps: AppDeps,
  actor: Actor,
  id: string,
  input: WorkoutInput,
): Promise<WorkoutView> {
  const trainer = await requireTrainer(deps.db, actor);
  return deps.db.transaction(async (tx) => {
    await lockUser(tx, trainer.userId);
    const workout = await loadOwned(tx, trainer.userId, id);
    if (workout.status === "archived") {
      throw new AppError("CONFLICT", "Este treino está arquivado.");
    }
    if (await hasInProgressAssignment(tx, id)) {
      throw new AppError(
        "CONFLICT",
        "Um aluno está realizando este treino. A edição será possível após o término.",
      );
    }
    const items = await resolveItems(tx, trainer.userId, input);
    const updated = await updateWorkoutRow(tx, id, {
      name: input.name,
      description: input.description,
      updatedAt: deps.clock(),
    });
    if (!updated) throw new AppError("NOT_FOUND", "Treino não encontrado.");
    await replaceWorkoutItems(tx, id, items);
    logger.info({ event: "workout.updated" });
    return (await viewsFor(tx, [updated]))[0]!;
  });
}

/** Arquiva o treino. Atribuições existentes continuam com a cópia recebida. */
export async function archiveWorkout(deps: AppDeps, actor: Actor, id: string): Promise<void> {
  const trainer = await requireTrainer(deps.db, actor);
  await deps.db.transaction(async (tx) => {
    await lockUser(tx, trainer.userId);
    const workout = await loadOwned(tx, trainer.userId, id);
    if (workout.status === "archived") {
      throw new AppError("CONFLICT", "Este treino já está arquivado.");
    }
    if (await hasInProgressAssignment(tx, id)) {
      throw new AppError(
        "CONFLICT",
        "Um aluno está realizando este treino. Arquive após o término.",
      );
    }
    await updateWorkoutRow(tx, id, { status: "archived", updatedAt: deps.clock() });
    logger.info({ event: "workout.archived" });
  });
}

/**
 * Nome do clone: "<nome original> clone N". N é o maior número já usado para
 * esse nome base, mais um, sem reaproveitar números (REQUISITOS §9.1).
 */
export function nextCloneName(baseName: string, existingNames: string[]): string {
  const escaped = baseName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escaped} clone (\\d+)$`);
  let highest = 0;
  for (const name of existingNames) {
    const match = pattern.exec(name);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `${baseName} clone ${highest + 1}`;
}

export async function duplicateWorkout(
  deps: AppDeps,
  actor: Actor,
  id: string,
): Promise<WorkoutView> {
  const trainer = await requireTrainer(deps.db, actor);
  return deps.db.transaction(async (tx) => {
    // Trava o personal para que duas duplicações simultâneas não reutilizem o mesmo número.
    await lockUser(tx, trainer.userId);
    const source = await loadOwned(tx, trainer.userId, id);
    const name = nextCloneName(source.name, await workoutNamesOfTrainer(tx, trainer.userId));
    if (name.length > 120) {
      throw new AppError(
        "VALIDATION_ERROR",
        "O nome do clone ficaria longo demais. Renomeie o treino original.",
      );
    }

    const copy = await insertWorkout(tx, {
      trainerId: trainer.userId,
      name,
      description: source.description,
      now: deps.clock(),
    });
    const sourceItems = await listWorkoutItems(tx, [source.id]);
    await replaceWorkoutItems(
      tx,
      copy.id,
      sourceItems.map((item) => ({
        exerciseId: item.exerciseId,
        sets: item.sets,
        reps: item.reps,
        restSeconds: item.restSeconds,
        loadKg: item.loadKg === null ? null : Number(item.loadKg),
        notes: item.notes,
      })),
    );
    logger.info({ event: "workout.duplicated" });
    return (await viewsFor(tx, [copy]))[0]!;
  });
}

function assignmentView(
  row: AssignmentRow,
  items: Awaited<ReturnType<typeof listAssignmentItems>>,
): AssignmentView {
  return {
    id: row.id,
    workoutId: row.workoutId,
    workoutName: row.workoutName,
    studentId: row.studentId,
    studentName: row.studentName,
    scheduleKind: row.scheduleKind,
    periodStart: row.periodStart,
    periodEnd: row.periodEnd,
    chosenStartDate: row.chosenStartDate,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    items: items
      .filter((item) => item.assignmentId === row.id)
      .map((item) => ({
        id: item.id,
        position: item.position,
        exerciseId: item.exerciseId ?? "",
        exerciseName: item.exerciseName,
        muscleGroup: item.muscleGroup,
        sets: item.sets,
        reps: item.reps,
        restSeconds: item.restSeconds,
        loadKg: item.loadKg === null ? null : Number(item.loadKg),
        notes: item.notes,
      })),
  };
}

/**
 * Atribui o treino ao aluno com vínculo ativo. Cria uma cópia imutável dos
 * exercícios. O mesmo treino pode ser atribuído de novo, inclusive em datas
 * diferentes, e cada atribuição tem identificador, estado e registros próprios.
 */
export async function assignWorkout(
  deps: AppDeps,
  actor: Actor,
  workoutId: string,
  input: AssignWorkoutInput,
): Promise<AssignmentView> {
  const trainer = await requireTrainer(deps.db, actor);
  const now = deps.clock();
  const today = todayInTimeZone(now);

  return deps.db.transaction(async (tx) => {
    const workout = await loadOwned(tx, trainer.userId, workoutId);
    if (workout.status === "archived") {
      throw new AppError("CONFLICT", "Treino arquivado não pode ser atribuído.");
    }
    await assertTrainerCanAccessStudent(tx, trainer.userId, input.studentId);
    if (await isBlockedBy(tx, trainer.userId, input.studentId)) {
      throw new AppError("FORBIDDEN", "Aluno bloqueado. Desbloqueie para atribuir treinos.");
    }

    const items = await listWorkoutItems(tx, [workout.id]);
    if (items.length === 0) {
      throw new AppError("VALIDATION_ERROR", "Adicione ao menos um exercício antes de atribuir.");
    }
    if (input.periodStart < today) {
      throw new AppError("VALIDATION_ERROR", "A data inicial não pode estar no passado.");
    }

    const periodEnd =
      input.scheduleKind === "flexible_start"
        ? addDays(input.periodStart, FLEXIBLE_WINDOW_DAYS - 1)
        : input.periodEnd!;

    const assignment = await insertAssignment(tx, {
      workoutId: workout.id,
      trainerId: trainer.userId,
      studentId: input.studentId,
      workoutName: workout.name,
      scheduleKind: input.scheduleKind,
      periodStart: input.periodStart,
      periodEnd,
      now,
    });
    await copyItemsToAssignment(tx, assignment.id, items);
    logger.info({ event: "workout.assigned" });

    const studentName = (await findUserPublicName(tx, input.studentId))?.fullName ?? "";
    const row: AssignmentRow = {
      ...assignment,
      studentName,
      studentUsername: "",
    };
    return assignmentView(row, await listAssignmentItems(tx, [assignment.id]));
  });
}

/** Atribuições feitas pelo personal. Com studentId, só do aluno com vínculo ativo. */
export async function listTrainerAssignments(
  deps: AppDeps,
  actor: Actor,
  studentId?: string,
): Promise<AssignmentView[]> {
  const trainer = await requireTrainer(deps.db, actor);
  if (studentId) await assertTrainerCanAccessStudent(deps.db, trainer.userId, studentId);
  const rows = await listAssignmentsOfTrainer(deps.db, trainer.userId, studentId);
  return buildAssignmentViews(deps.db, rows);
}

/** Atribuições recebidas pelo aluno, de todos os personais. */
export async function listStudentAssignments(
  deps: AppDeps,
  actor: Actor,
): Promise<AssignmentView[]> {
  const user = requireAuthenticated(actor);
  const rows = await listAssignmentsOfStudent(deps.db, user.userId);
  return buildAssignmentViews(deps.db, rows);
}

async function buildAssignmentViews(db: DbOrTx, rows: AssignmentRow[]): Promise<AssignmentView[]> {
  const items = await listAssignmentItems(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => assignmentView(row, items));
}
