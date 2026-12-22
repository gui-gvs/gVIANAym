import { FLEXIBLE_WINDOW_DAYS, todayInTimeZone } from "@/modules/workouts/schedule";
import { buildAssignmentViews } from "@/modules/workouts/views";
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
  expireScheduledAssignments,
  listAssignmentsOfStudent,
  listAssignmentsOfTrainer,
  listWorkoutItems,
  listWorkoutsOfTrainer,
  replaceWorkoutItems,
  updateWorkoutRow,
  workoutNamesOfTrainer,
  type AssignmentRecord,
  type AssignmentRow,
  type ItemRow,
  type NewItem,
  type CopyItem,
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
export interface ResolvedItem extends NewItem {
  exerciseName: string;
  muscleGroup: ItemRow["muscleGroup"];
}

export async function resolveItems(
  db: DbOrTx,
  trainerId: string,
  items: WorkoutInput["items"],
): Promise<ResolvedItem[]> {
  const resolved: ResolvedItem[] = [];
  for (const item of items) {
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
      exerciseName: exercise.name,
      muscleGroup: exercise.muscleGroup,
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
    const items = await resolveItems(tx, trainer.userId, input.items);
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
    const items = await resolveItems(tx, trainer.userId, input.items);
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
    const items = await listWorkoutItems(tx, [workout.id]);
    const assignment = await createAssignmentFor(tx, {
      trainerId: trainer.userId,
      workout,
      items,
      studentId: input.studentId,
      schedule: input,
      now,
      today,
      batchId: null,
    });
    const studentName = (await findUserPublicName(tx, input.studentId))?.fullName ?? "";
    const row: AssignmentRow = { ...assignment, studentName, studentUsername: "" };
    return (await buildAssignmentViews(tx, [row], { now, today, viewer: "trainer" }))[0]!;
  });
}

/**
 * Cria uma atribuição para um aluno com vínculo ativo, não bloqueado. Regras de
 * programação e de elegibilidade ficam aqui, para atribuição única, de grupo e de aula.
 */
export async function createAssignmentFor(
  tx: DbOrTx,
  args: {
    trainerId: string;
    workout: WorkoutRecord;
    items: CopyItem[];
    studentId: string;
    schedule: {
      scheduleKind: "fixed_period" | "flexible_start";
      periodStart: string;
      periodEnd: string | null;
    };
    now: Date;
    today: string;
    batchId: string | null;
  },
): Promise<AssignmentRecord> {
  if (args.workout.status === "archived") {
    throw new AppError("CONFLICT", "Treino arquivado não pode ser atribuído.");
  }
  await assertTrainerCanAccessStudent(tx, args.trainerId, args.studentId);
  if (await isBlockedBy(tx, args.trainerId, args.studentId)) {
    throw new AppError("FORBIDDEN", "Aluno bloqueado. Desbloqueie para atribuir treinos.");
  }
  if (args.items.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Adicione ao menos um exercício antes de atribuir.");
  }
  if (args.schedule.periodStart < args.today) {
    throw new AppError("VALIDATION_ERROR", "A data inicial não pode estar no passado.");
  }

  const periodEnd =
    args.schedule.scheduleKind === "flexible_start"
      ? addDays(args.schedule.periodStart, FLEXIBLE_WINDOW_DAYS - 1)
      : args.schedule.periodEnd!;

  const assignment = await insertAssignment(tx, {
    workoutId: args.workout.id,
    trainerId: args.trainerId,
    studentId: args.studentId,
    workoutName: args.workout.name,
    scheduleKind: args.schedule.scheduleKind,
    periodStart: args.schedule.periodStart,
    periodEnd,
    batchId: args.batchId,
    now: args.now,
  });
  await copyItemsToAssignment(tx, assignment.id, args.items);
  logger.info({ event: "workout.assigned" });
  return assignment;
}

/** Atribuições feitas pelo personal. Com studentId, só do aluno com vínculo ativo. */
export async function listTrainerAssignments(
  deps: AppDeps,
  actor: Actor,
  studentId?: string,
): Promise<AssignmentView[]> {
  const trainer = await requireTrainer(deps.db, actor);
  if (studentId) await assertTrainerCanAccessStudent(deps.db, trainer.userId, studentId);
  const now = deps.clock();
  const today = todayInTimeZone(now);
  await expireScheduledAssignments(deps.db, today);
  const rows = await listAssignmentsOfTrainer(deps.db, trainer.userId, studentId);
  return buildAssignmentViews(deps.db, rows, { now, today, viewer: "trainer" });
}

/** Atribuições recebidas pelo aluno, de todos os personais. */
export async function listStudentAssignments(
  deps: AppDeps,
  actor: Actor,
): Promise<AssignmentView[]> {
  const user = requireAuthenticated(actor);
  const now = deps.clock();
  const today = todayInTimeZone(now);
  await expireScheduledAssignments(deps.db, today);
  const rows = await listAssignmentsOfStudent(deps.db, user.userId);
  return buildAssignmentViews(deps.db, rows, { now, today, viewer: "student" });
}
