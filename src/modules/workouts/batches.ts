import type { Actor } from "@/authorization/actor";
import { requireTrainer } from "@/authorization/policies";
import type { DbOrTx } from "@/db/client";
import type {
  AssignmentView,
  ClassAssignInput,
  AssignGroupInput,
} from "@/shared/contracts/workouts";
import { AppError } from "@/shared/errors/app-error";
import type { AppDeps } from "@/shared/deps";
import { logger } from "@/shared/logging/logger";
import { findGroupOwned, listEligibleMembers } from "@/modules/groups/repository";
import { findUserPublicName, lockUser } from "@/modules/relationships/repository";
import { todayInTimeZone } from "@/modules/workouts/schedule";
import {
  insertBatch,
  listWorkoutItems,
  findWorkoutOwned,
  type AssignmentRow,
  type CopyItem,
  type WorkoutRecord,
} from "@/modules/workouts/repository";
import { createAssignmentFor, resolveItems } from "@/modules/workouts/service";
import { buildAssignmentViews } from "@/modules/workouts/views";

/**
 * Atribuições em conjunto: grupo e aula compartilhada (REQUISITOS §9, §12).
 * Cada aluno recebe a própria atribuição, com registros individuais (§12.2).
 */

export interface BatchResult {
  batchId: string;
  assigned: AssignmentView[];
  /** Membros do grupo não atribuídos, com o motivo (bloqueio). */
  skipped: { studentId: string; studentName: string; reason: string }[];
}

async function loadOwnedWorkout(
  db: DbOrTx,
  trainerId: string,
  workoutId: string,
): Promise<WorkoutRecord> {
  const workout = await findWorkoutOwned(db, workoutId, trainerId);
  if (!workout) throw new AppError("NOT_FOUND", "Treino não encontrado.");
  return workout;
}

export async function assignWorkoutToGroup(
  deps: AppDeps,
  actor: Actor,
  workoutId: string,
  groupId: string,
  input: AssignGroupInput,
): Promise<BatchResult> {
  const trainer = await requireTrainer(deps.db, actor);
  const now = deps.clock();
  const today = todayInTimeZone(now);

  return deps.db.transaction(async (tx) => {
    await lockUser(tx, trainer.userId);
    const workout = await loadOwnedWorkout(tx, trainer.userId, workoutId);
    const group = await findGroupOwned(tx, groupId, trainer.userId);
    if (!group) throw new AppError("NOT_FOUND", "Grupo não encontrado.");
    if (group.archivedAt) throw new AppError("CONFLICT", "Grupo arquivado não recebe treinos.");

    const items = await listWorkoutItems(tx, [workout.id]);
    const batch = await insertBatch(tx, {
      trainerId: trainer.userId,
      kind: "group",
      title: group.name,
      groupId,
      workoutId: workout.id,
      now,
    });

    const members = await listEligibleMembers(tx, groupId, trainer.userId);
    const assigned: AssignmentRow[] = [];
    const skipped: BatchResult["skipped"] = [];

    for (const member of members) {
      if (member.blocked) {
        skipped.push({
          studentId: member.studentId,
          studentName: member.studentName,
          reason: "Aluno bloqueado. Não recebe o treino até ser desbloqueado.",
        });
        continue;
      }
      const record = await createAssignmentFor(tx, {
        trainerId: trainer.userId,
        workout,
        items,
        studentId: member.studentId,
        schedule: input,
        now,
        today,
        batchId: batch.id,
      });
      assigned.push({
        ...record,
        studentName: member.studentName,
        studentUsername: member.studentUsername,
      });
    }

    logger.info({ event: "workout.group_assigned" });
    return {
      batchId: batch.id,
      assigned: await buildAssignmentViews(tx, assigned, { now, today, viewer: "trainer" }),
      skipped,
    };
  });
}

export async function assignWorkoutToClass(
  deps: AppDeps,
  actor: Actor,
  workoutId: string,
  input: ClassAssignInput,
): Promise<BatchResult> {
  const trainer = await requireTrainer(deps.db, actor);
  const now = deps.clock();
  const today = todayInTimeZone(now);

  return deps.db.transaction(async (tx) => {
    await lockUser(tx, trainer.userId);
    const workout = await loadOwnedWorkout(tx, trainer.userId, workoutId);
    const templateItems = await listWorkoutItems(tx, [workout.id]);

    const batch = await insertBatch(tx, {
      trainerId: trainer.userId,
      kind: "class",
      title: input.title,
      groupId: null,
      workoutId: workout.id,
      now,
    });

    const overrides = new Map(
      input.overrides.map((override) => [override.studentId, override.items]),
    );
    const assigned: AssignmentRow[] = [];
    for (const studentId of input.studentIds) {
      const override = overrides.get(studentId);
      const items: CopyItem[] = override
        ? (await resolveItems(tx, trainer.userId, override)).map((item, index) => ({
            position: index + 1,
            exerciseId: item.exerciseId,
            exerciseName: item.exerciseName,
            muscleGroup: item.muscleGroup,
            sets: item.sets,
            reps: item.reps,
            restSeconds: item.restSeconds,
            loadKg: item.loadKg === null ? null : String(item.loadKg),
            notes: item.notes,
          }))
        : templateItems;

      const record = await createAssignmentFor(tx, {
        trainerId: trainer.userId,
        workout,
        items,
        studentId,
        schedule: input,
        now,
        today,
        batchId: batch.id,
      });
      const name = (await findUserPublicName(tx, studentId))?.fullName ?? "";
      assigned.push({ ...record, studentName: name, studentUsername: "" });
    }

    logger.info({ event: "workout.class_assigned" });
    return {
      batchId: batch.id,
      assigned: await buildAssignmentViews(tx, assigned, { now, today, viewer: "trainer" }),
      skipped: [],
    };
  });
}
