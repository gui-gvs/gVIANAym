import type { DbOrTx } from "@/db/client";
import type { AssignmentView, ExecutionView, WorkoutItemView } from "@/shared/contracts/workouts";
import { activeSeconds, displayStatus, dueOn, opensOn } from "@/modules/workouts/schedule";
import {
  findExecutions,
  findLoads,
  listAssignmentItems,
  type AssignmentRow,
} from "@/modules/workouts/repository";

/**
 * Montagem das atribuições para exibição (ARQUITETURA §4.2: leitura fica no módulo).
 * Aluno vê a execução em andamento. Personal vê a execução só após a finalização.
 */
export interface ViewContext {
  now: Date;
  today: string;
  viewer: "student" | "trainer";
}

export async function buildAssignmentViews(
  db: DbOrTx,
  rows: AssignmentRow[],
  context: ViewContext,
): Promise<AssignmentView[]> {
  const assignmentIds = rows.map((row) => row.id);
  const [items, executions] = await Promise.all([
    listAssignmentItems(db, assignmentIds),
    findExecutions(db, assignmentIds),
  ]);
  const loads = await findLoads(
    db,
    executions.map((execution) => execution.id),
  );

  return rows.map((row) => {
    const execution = executions.find((candidate) => candidate.assignmentId === row.id);
    const visible =
      execution !== undefined && (context.viewer === "student" || execution.status === "finished");

    let executionView: ExecutionView | null = null;
    if (execution && visible) {
      const elapsed =
        execution.status === "finished" && execution.durationSeconds !== null
          ? execution.durationSeconds
          : activeSeconds(
              {
                startedAt: execution.startedAt,
                pausedAt: execution.pausedAt,
                pausedMs: execution.pausedMs,
                finishedAt: execution.finishedAt,
              },
              context.now,
            );
      executionView = {
        status: execution.status,
        startedAt: execution.startedAt.toISOString(),
        finishedAt: execution.finishedAt?.toISOString() ?? null,
        elapsedSeconds: elapsed,
        loads: loads
          .filter((load) => load.executionId === execution.id)
          .map((load) => ({
            itemId: load.itemId,
            setNumber: load.setNumber,
            loadKg: Number(load.loadKg),
            completed: load.completed,
          })),
      };
    }

    const itemViews: WorkoutItemView[] = items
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
      }));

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
      displayStatus: displayStatus(row, context.today),
      opensOn: opensOn(row),
      dueOn: dueOn(row),
      execution: executionView,
      items: itemViews,
      createdAt: row.createdAt.toISOString(),
    };
  });
}
