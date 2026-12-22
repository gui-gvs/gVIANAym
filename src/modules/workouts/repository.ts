import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import {
  assignmentBatches,
  exercises,
  users,
  workoutAssignmentItems,
  workoutAssignments,
  workoutExecutionLoads,
  workoutExecutions,
  workoutItems,
  workouts,
} from "@/db/schema";

/**
 * Único ponto de acesso às tabelas de treinos e atribuições (ARQUITETURA §4.2).
 */

export type WorkoutRecord = typeof workouts.$inferSelect;
export type AssignmentRecord = typeof workoutAssignments.$inferSelect;

export interface ItemRow {
  id: string;
  workoutId: string;
  position: number;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: (typeof exercises.$inferSelect)["muscleGroup"];
  sets: number;
  reps: string | null;
  restSeconds: number;
  loadKg: string | null;
  notes: string | null;
}

export interface NewItem {
  exerciseId: string;
  sets: number;
  reps: string | null;
  restSeconds: number;
  loadKg: number | null;
  notes: string | null;
}

export async function findWorkoutOwned(
  db: DbOrTx,
  workoutId: string,
  trainerId: string,
): Promise<WorkoutRecord | undefined> {
  const [row] = await db
    .select()
    .from(workouts)
    .where(and(eq(workouts.id, workoutId), eq(workouts.trainerId, trainerId)))
    .limit(1);
  return row;
}

export async function listWorkoutsOfTrainer(
  db: DbOrTx,
  trainerId: string,
  status?: "active" | "archived",
): Promise<WorkoutRecord[]> {
  return db
    .select()
    .from(workouts)
    .where(and(eq(workouts.trainerId, trainerId), status ? eq(workouts.status, status) : undefined))
    .orderBy(asc(workouts.name));
}

export async function workoutNamesOfTrainer(db: DbOrTx, trainerId: string): Promise<string[]> {
  const rows = await db
    .select({ name: workouts.name })
    .from(workouts)
    .where(eq(workouts.trainerId, trainerId));
  return rows.map((row) => row.name);
}

export async function insertWorkout(
  db: DbOrTx,
  values: { trainerId: string; name: string; description: string | null; now: Date },
): Promise<WorkoutRecord> {
  const [row] = await db
    .insert(workouts)
    .values({
      trainerId: values.trainerId,
      name: values.name,
      description: values.description,
      createdAt: values.now,
      updatedAt: values.now,
    })
    .returning();
  if (!row) throw new Error("insert de treino sem retorno");
  return row;
}

export async function updateWorkoutRow(
  db: DbOrTx,
  workoutId: string,
  values: Partial<typeof workouts.$inferInsert>,
): Promise<WorkoutRecord | undefined> {
  const [row] = await db.update(workouts).set(values).where(eq(workouts.id, workoutId)).returning();
  return row;
}

export async function replaceWorkoutItems(
  db: DbOrTx,
  workoutId: string,
  items: NewItem[],
): Promise<void> {
  await db.delete(workoutItems).where(eq(workoutItems.workoutId, workoutId));
  if (items.length === 0) return;
  await db.insert(workoutItems).values(
    items.map((item, index) => ({
      workoutId,
      position: index + 1,
      exerciseId: item.exerciseId,
      sets: item.sets,
      reps: item.reps,
      restSeconds: item.restSeconds,
      loadKg: item.loadKg === null ? null : String(item.loadKg),
      notes: item.notes,
    })),
  );
}

/** Itens do treino, com nome e grupo atuais do exercício, em ordem. */
export async function listWorkoutItems(db: DbOrTx, workoutIds: string[]): Promise<ItemRow[]> {
  if (workoutIds.length === 0) return [];
  return db
    .select({
      id: workoutItems.id,
      workoutId: workoutItems.workoutId,
      position: workoutItems.position,
      exerciseId: workoutItems.exerciseId,
      exerciseName: exercises.name,
      muscleGroup: exercises.muscleGroup,
      sets: workoutItems.sets,
      reps: workoutItems.reps,
      restSeconds: workoutItems.restSeconds,
      loadKg: workoutItems.loadKg,
      notes: workoutItems.notes,
    })
    .from(workoutItems)
    .innerJoin(exercises, eq(exercises.id, workoutItems.exerciseId))
    .where(inArray(workoutItems.workoutId, workoutIds))
    .orderBy(asc(workoutItems.position));
}

/** Há execução em andamento por aluno neste treino? Bloqueia edição (REQUISITOS §9.2). */
export async function hasInProgressAssignment(db: DbOrTx, workoutId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: workoutAssignments.id })
    .from(workoutAssignments)
    .where(
      and(
        eq(workoutAssignments.workoutId, workoutId),
        eq(workoutAssignments.status, "in_progress"),
      ),
    )
    .limit(1);
  return row !== undefined;
}

export async function insertAssignment(
  db: DbOrTx,
  values: {
    workoutId: string;
    trainerId: string;
    studentId: string;
    workoutName: string;
    scheduleKind: AssignmentRecord["scheduleKind"];
    periodStart: string;
    periodEnd: string;
    batchId?: string | null;
    now: Date;
  },
): Promise<AssignmentRecord> {
  const [row] = await db
    .insert(workoutAssignments)
    .values({ ...values, createdAt: values.now, updatedAt: values.now })
    .returning();
  if (!row) throw new Error("insert de atribuição sem retorno");
  return row;
}

/** Copia os exercícios do modelo para a atribuição. Cópia imutável (REQUISITOS §9.2). */
/** Item já resolvido para cópia: vale para o modelo e para exercícios personalizados de aula. */
export interface CopyItem {
  position: number;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: ItemRow["muscleGroup"];
  sets: number;
  reps: string | null;
  restSeconds: number;
  loadKg: string | null;
  notes: string | null;
}

export async function copyItemsToAssignment(
  db: DbOrTx,
  assignmentId: string,
  items: CopyItem[],
): Promise<void> {
  if (items.length === 0) return;
  await db.insert(workoutAssignmentItems).values(
    items.map((item) => ({
      assignmentId,
      position: item.position,
      exerciseId: item.exerciseId,
      exerciseName: item.exerciseName,
      muscleGroup: item.muscleGroup,
      sets: item.sets,
      reps: item.reps,
      restSeconds: item.restSeconds,
      loadKg: item.loadKg,
      notes: item.notes,
    })),
  );
}

export interface AssignmentRow extends AssignmentRecord {
  studentName: string;
  studentUsername: string;
}

export async function listAssignmentsOfTrainer(
  db: DbOrTx,
  trainerId: string,
  studentId?: string,
): Promise<AssignmentRow[]> {
  return db
    .select({
      ...assignmentColumns,
      studentName: users.fullName,
      studentUsername: users.username,
    })
    .from(workoutAssignments)
    .innerJoin(users, eq(users.id, workoutAssignments.studentId))
    .where(
      and(
        eq(workoutAssignments.trainerId, trainerId),
        studentId ? eq(workoutAssignments.studentId, studentId) : undefined,
      ),
    )
    .orderBy(desc(workoutAssignments.periodStart), desc(workoutAssignments.createdAt));
}

export async function listAssignmentsOfStudent(
  db: DbOrTx,
  studentId: string,
): Promise<AssignmentRow[]> {
  return db
    .select({
      ...assignmentColumns,
      studentName: users.fullName,
      studentUsername: users.username,
    })
    .from(workoutAssignments)
    .innerJoin(users, eq(users.id, workoutAssignments.studentId))
    .where(eq(workoutAssignments.studentId, studentId))
    .orderBy(desc(workoutAssignments.periodStart), desc(workoutAssignments.createdAt));
}

export async function listAssignmentItems(
  db: DbOrTx,
  assignmentIds: string[],
): Promise<
  {
    id: string;
    assignmentId: string;
    position: number;
    exerciseId: string | null;
    exerciseName: string;
    muscleGroup: ItemRow["muscleGroup"];
    sets: number;
    reps: string | null;
    restSeconds: number;
    loadKg: string | null;
    notes: string | null;
  }[]
> {
  if (assignmentIds.length === 0) return [];
  return db
    .select({
      id: workoutAssignmentItems.id,
      assignmentId: workoutAssignmentItems.assignmentId,
      position: workoutAssignmentItems.position,
      exerciseId: workoutAssignmentItems.exerciseId,
      exerciseName: workoutAssignmentItems.exerciseName,
      muscleGroup: workoutAssignmentItems.muscleGroup,
      sets: workoutAssignmentItems.sets,
      reps: workoutAssignmentItems.reps,
      restSeconds: workoutAssignmentItems.restSeconds,
      loadKg: workoutAssignmentItems.loadKg,
      notes: workoutAssignmentItems.notes,
    })
    .from(workoutAssignmentItems)
    .where(inArray(workoutAssignmentItems.assignmentId, assignmentIds))
    .orderBy(asc(workoutAssignmentItems.position));
}

/** Contagem simples para mensagens e testes. */
export async function countAssignments(db: DbOrTx, workoutId: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(workoutAssignments)
    .where(eq(workoutAssignments.workoutId, workoutId));
  return row?.total ?? 0;
}

const assignmentColumns = {
  id: workoutAssignments.id,
  workoutId: workoutAssignments.workoutId,
  trainerId: workoutAssignments.trainerId,
  studentId: workoutAssignments.studentId,
  workoutName: workoutAssignments.workoutName,
  scheduleKind: workoutAssignments.scheduleKind,
  periodStart: workoutAssignments.periodStart,
  periodEnd: workoutAssignments.periodEnd,
  chosenStartDate: workoutAssignments.chosenStartDate,
  status: workoutAssignments.status,
  batchId: workoutAssignments.batchId,
  createdAt: workoutAssignments.createdAt,
  updatedAt: workoutAssignments.updatedAt,
};

export async function findAssignmentRow(
  db: DbOrTx,
  assignmentId: string,
  lock = false,
): Promise<AssignmentRecord | undefined> {
  const query = db
    .select()
    .from(workoutAssignments)
    .where(eq(workoutAssignments.id, assignmentId))
    .limit(1);
  const [row] = lock ? await query.for("update") : await query;
  return row;
}

/** Marca como "não realizado" as atribuições programadas cujo dia já passou (REQUISITOS §10.1). */
export async function expireScheduledAssignments(db: DbOrTx, today: string): Promise<number> {
  const rows = await db
    .update(workoutAssignments)
    .set({ status: "not_done", updatedAt: sql`now()` })
    .where(
      and(
        eq(workoutAssignments.status, "scheduled"),
        sql`(CASE WHEN ${workoutAssignments.scheduleKind} = 'fixed_period'
              THEN ${workoutAssignments.periodEnd}
              ELSE COALESCE(${workoutAssignments.chosenStartDate}, ${workoutAssignments.periodEnd})
            END) < ${today}::date`,
      ),
    )
    .returning({ id: workoutAssignments.id });
  return rows.length;
}

export async function setAssignmentFields(
  db: DbOrTx,
  assignmentId: string,
  values: Partial<typeof workoutAssignments.$inferInsert>,
): Promise<void> {
  await db.update(workoutAssignments).set(values).where(eq(workoutAssignments.id, assignmentId));
}

export type ExecutionRecord = typeof workoutExecutions.$inferSelect;

export async function findExecution(
  db: DbOrTx,
  assignmentId: string,
): Promise<ExecutionRecord | undefined> {
  const [row] = await db
    .select()
    .from(workoutExecutions)
    .where(eq(workoutExecutions.assignmentId, assignmentId))
    .limit(1);
  return row;
}

export async function findExecutions(
  db: DbOrTx,
  assignmentIds: string[],
): Promise<ExecutionRecord[]> {
  if (assignmentIds.length === 0) return [];
  return db
    .select()
    .from(workoutExecutions)
    .where(inArray(workoutExecutions.assignmentId, assignmentIds));
}

export async function insertExecution(
  db: DbOrTx,
  values: { assignmentId: string; startedAt: Date },
): Promise<ExecutionRecord> {
  const [row] = await db
    .insert(workoutExecutions)
    .values({ assignmentId: values.assignmentId, status: "running", startedAt: values.startedAt })
    .returning();
  if (!row) throw new Error("insert de execução sem retorno");
  return row;
}

export async function updateExecution(
  db: DbOrTx,
  executionId: string,
  values: Partial<typeof workoutExecutions.$inferInsert>,
): Promise<void> {
  await db.update(workoutExecutions).set(values).where(eq(workoutExecutions.id, executionId));
}

export async function upsertLoad(
  db: DbOrTx,
  values: {
    executionId: string;
    itemId: string;
    setNumber: number;
    loadKg: number;
    completed?: boolean;
    now: Date;
  },
): Promise<void> {
  await db
    .insert(workoutExecutionLoads)
    .values({
      executionId: values.executionId,
      itemId: values.itemId,
      setNumber: values.setNumber,
      loadKg: String(values.loadKg),
      completed: values.completed ?? false,
      updatedAt: values.now,
    })
    .onConflictDoUpdate({
      target: [
        workoutExecutionLoads.executionId,
        workoutExecutionLoads.itemId,
        workoutExecutionLoads.setNumber,
      ],
      set: {
        loadKg: String(values.loadKg),
        ...(values.completed === undefined ? {} : { completed: values.completed }),
        updatedAt: values.now,
      },
    });
}

export async function findLoads(db: DbOrTx, executionIds: string[]) {
  if (executionIds.length === 0) return [];
  return db
    .select({
      executionId: workoutExecutionLoads.executionId,
      itemId: workoutExecutionLoads.itemId,
      setNumber: workoutExecutionLoads.setNumber,
      loadKg: workoutExecutionLoads.loadKg,
      completed: workoutExecutionLoads.completed,
    })
    .from(workoutExecutionLoads)
    .where(inArray(workoutExecutionLoads.executionId, executionIds))
    .orderBy(asc(workoutExecutionLoads.setNumber));
}

export async function insertBatch(
  db: DbOrTx,
  values: {
    trainerId: string;
    kind: "group" | "class";
    title: string;
    groupId: string | null;
    workoutId: string;
    now: Date;
  },
): Promise<{ id: string }> {
  const [row] = await db
    .insert(assignmentBatches)
    .values({
      trainerId: values.trainerId,
      kind: values.kind,
      title: values.title,
      groupId: values.groupId,
      workoutId: values.workoutId,
      createdAt: values.now,
    })
    .returning({ id: assignmentBatches.id });
  if (!row) throw new Error("insert de lote sem retorno");
  return row;
}
