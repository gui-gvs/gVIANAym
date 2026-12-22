import type { Actor } from "@/authorization/actor";
import { requireAuthenticated } from "@/authorization/actor";
import { requireTrainer } from "@/authorization/policies";
import type { DbOrTx } from "@/db/client";
import type { AssignmentView } from "@/shared/contracts/workouts";
import { AppError } from "@/shared/errors/app-error";
import type { AppDeps } from "@/shared/deps";
import { logger } from "@/shared/logging/logger";
import {
  activeSeconds,
  canStartExecution,
  displayStatus,
  todayInTimeZone,
  validateStartChoice,
  FLEXIBLE_WINDOW_DAYS,
} from "@/modules/workouts/schedule";
import {
  findAssignmentRow,
  findExecution,
  insertExecution,
  listAssignmentItems,
  listAssignmentsOfStudent,
  listAssignmentsOfTrainer,
  setAssignmentFields,
  updateExecution,
  upsertLoad,
  type AssignmentRecord,
} from "@/modules/workouts/repository";
import { buildAssignmentViews } from "@/modules/workouts/views";

/**
 * Execução do treino pelo aluno e reabertura pelo personal (REQUISITOS §10.1, §11).
 *
 * - O aluno só mexe nas próprias atribuições (NOT_FOUND para as demais).
 * - Todo estado é gravado no servidor, sob trava da linha da atribuição.
 * - O cronômetro é calculado no servidor. Pausar congela o tempo.
 * - Finalizar congela o registro: não há novas cargas nem nova execução.
 */

async function ownedByStudent(
  db: DbOrTx,
  studentId: string,
  assignmentId: string,
  lock = false,
): Promise<AssignmentRecord> {
  const row = await findAssignmentRow(db, assignmentId, lock);
  if (!row || row.studentId !== studentId) {
    throw new AppError("NOT_FOUND", "Treino não encontrado.");
  }
  return row;
}

async function studentView(
  deps: AppDeps,
  studentId: string,
  assignmentId: string,
): Promise<AssignmentView> {
  const now = deps.clock();
  const today = todayInTimeZone(now);
  const rows = await listAssignmentsOfStudent(deps.db, studentId);
  const row = rows.find((candidate) => candidate.id === assignmentId);
  if (!row) throw new AppError("NOT_FOUND", "Treino não encontrado.");
  return (await buildAssignmentViews(deps.db, [row], { now, today, viewer: "student" }))[0]!;
}

export async function chooseStartDate(
  deps: AppDeps,
  actor: Actor,
  assignmentId: string,
  date: string,
): Promise<AssignmentView> {
  const user = requireAuthenticated(actor);
  const now = deps.clock();
  const today = todayInTimeZone(now);
  await deps.db.transaction(async (tx) => {
    const row = await ownedByStudent(tx, user.userId, assignmentId, true);
    const problem = validateStartChoice(row, date, today);
    if (problem) throw new AppError("CONFLICT", problem);
    await setAssignmentFields(tx, assignmentId, { chosenStartDate: date, updatedAt: now });
    logger.info({ event: "workout.start_chosen" });
  });
  return studentView(deps, user.userId, assignmentId);
}

export async function startExecution(
  deps: AppDeps,
  actor: Actor,
  assignmentId: string,
): Promise<AssignmentView> {
  const user = requireAuthenticated(actor);
  const now = deps.clock();
  const today = todayInTimeZone(now);
  await deps.db.transaction(async (tx) => {
    const row = await ownedByStudent(tx, user.userId, assignmentId, true);
    if (!canStartExecution(row, today)) {
      const status = displayStatus(row, today);
      const message =
        status === "scheduled"
          ? "Este treino ainda não está disponível. Ele começa na data programada."
          : status === "awaiting_start_choice"
            ? "Escolha o dia de início antes de começar o treino."
            : status === "not_done"
              ? "O prazo deste treino terminou. Peça ao personal para reabri-lo."
              : "Este treino não pode ser iniciado agora.";
      throw new AppError("CONFLICT", message);
    }
    await insertExecution(tx, { assignmentId, startedAt: now });
    await setAssignmentFields(tx, assignmentId, { status: "in_progress", updatedAt: now });
    logger.info({ event: "workout.execution_started" });
  });
  return studentView(deps, user.userId, assignmentId);
}

export async function pauseExecution(
  deps: AppDeps,
  actor: Actor,
  assignmentId: string,
): Promise<AssignmentView> {
  return changeRunState(deps, actor, assignmentId, "pause");
}

export async function resumeExecution(
  deps: AppDeps,
  actor: Actor,
  assignmentId: string,
): Promise<AssignmentView> {
  return changeRunState(deps, actor, assignmentId, "resume");
}

async function changeRunState(
  deps: AppDeps,
  actor: Actor,
  assignmentId: string,
  action: "pause" | "resume",
): Promise<AssignmentView> {
  const user = requireAuthenticated(actor);
  const now = deps.clock();
  await deps.db.transaction(async (tx) => {
    await ownedByStudent(tx, user.userId, assignmentId, true);
    const execution = await findExecution(tx, assignmentId);
    if (!execution || execution.status === "finished") {
      throw new AppError("CONFLICT", "Não há execução em andamento.");
    }
    if (action === "pause") {
      if (execution.status === "paused")
        throw new AppError("CONFLICT", "O treino já está pausado.");
      await updateExecution(tx, execution.id, { status: "paused", pausedAt: now });
    } else {
      if (execution.status !== "paused" || execution.pausedAt === null) {
        throw new AppError("CONFLICT", "O treino não está pausado.");
      }
      const pausedMs = execution.pausedMs + (now.getTime() - execution.pausedAt.getTime());
      await updateExecution(tx, execution.id, { status: "running", pausedAt: null, pausedMs });
    }
  });
  return studentView(deps, user.userId, assignmentId);
}

/** Cargas gerais (setNumber 0) ou por série. Pode ser atualizada enquanto o treino não foi finalizado. */
export async function saveExecutionLoads(
  deps: AppDeps,
  actor: Actor,
  assignmentId: string,
  loads: { itemId: string; setNumber: number; loadKg: number; completed?: boolean }[],
): Promise<AssignmentView> {
  const user = requireAuthenticated(actor);
  const now = deps.clock();
  await deps.db.transaction(async (tx) => {
    await ownedByStudent(tx, user.userId, assignmentId, true);
    const execution = await findExecution(tx, assignmentId);
    if (!execution || execution.status === "finished") {
      throw new AppError("CONFLICT", "Não é possível registrar cargas fora de uma execução ativa.");
    }
    const items = await listAssignmentItems(tx, [assignmentId]);
    for (const load of loads) {
      const item = items.find((candidate) => candidate.id === load.itemId);
      if (!item) throw new AppError("VALIDATION_ERROR", "Exercício não pertence a este treino.");
      if (load.setNumber > item.sets) {
        throw new AppError("VALIDATION_ERROR", `"${item.exerciseName}" tem ${item.sets} séries.`);
      }
      await upsertLoad(tx, {
        executionId: execution.id,
        itemId: load.itemId,
        setNumber: load.setNumber,
        loadKg: load.loadKg,
        completed: load.completed,
        now,
      });
    }
  });
  return studentView(deps, user.userId, assignmentId);
}

export async function finishExecution(
  deps: AppDeps,
  actor: Actor,
  assignmentId: string,
): Promise<AssignmentView> {
  const user = requireAuthenticated(actor);
  const now = deps.clock();
  await deps.db.transaction(async (tx) => {
    await ownedByStudent(tx, user.userId, assignmentId, true);
    const execution = await findExecution(tx, assignmentId);
    if (!execution || execution.status === "finished") {
      throw new AppError("CONFLICT", "Não há execução em andamento para finalizar.");
    }
    // Pausa em aberto entra no total de pausas antes do cálculo final.
    const pausedMs =
      execution.status === "paused" && execution.pausedAt !== null
        ? execution.pausedMs + (now.getTime() - execution.pausedAt.getTime())
        : execution.pausedMs;
    const duration = activeSeconds(
      { startedAt: execution.startedAt, pausedAt: null, pausedMs, finishedAt: now },
      now,
    );
    await updateExecution(tx, execution.id, {
      status: "finished",
      pausedAt: null,
      pausedMs,
      finishedAt: now,
      durationSeconds: duration,
    });
    await setAssignmentFields(tx, assignmentId, { status: "completed", updatedAt: now });
    logger.info({ event: "workout.finished" });
  });
  return studentView(deps, user.userId, assignmentId);
}

/** Personal reabre um treino "não realizado" (REQUISITOS §10.1). Só ele pode fazê-lo. */
export async function reopenAssignment(
  deps: AppDeps,
  actor: Actor,
  assignmentId: string,
  periodEnd?: string,
): Promise<AssignmentView> {
  const trainer = await requireTrainer(deps.db, actor);
  const now = deps.clock();
  const today = todayInTimeZone(now);
  await deps.db.transaction(async (tx) => {
    const row = await findAssignmentRow(tx, assignmentId, true);
    if (!row || row.trainerId !== trainer.userId) {
      throw new AppError("NOT_FOUND", "Atribuição não encontrada.");
    }
    if (row.status !== "not_done") {
      throw new AppError("CONFLICT", "Só é possível reabrir um treino não realizado.");
    }

    if (row.scheduleKind === "flexible_start") {
      // A janela é recalculada a partir de hoje e o aluno escolhe o dia de novo.
      const flexibleEnd = addDays(today, FLEXIBLE_WINDOW_DAYS - 1);
      await setAssignmentFields(tx, assignmentId, {
        status: "scheduled",
        periodStart: today,
        periodEnd: flexibleEnd,
        chosenStartDate: null,
        updatedAt: now,
      });
    } else {
      if (!periodEnd || periodEnd < today) {
        throw new AppError("VALIDATION_ERROR", "Informe uma data final igual ou posterior a hoje.");
      }
      if (periodEnd < row.periodStart) {
        throw new AppError("VALIDATION_ERROR", "A data final não pode ser anterior à inicial.");
      }
      await setAssignmentFields(tx, assignmentId, {
        status: "scheduled",
        periodEnd,
        updatedAt: now,
      });
    }
    logger.info({ event: "workout.reopened" });
  });

  const rows = await listAssignmentsOfTrainer(deps.db, trainer.userId);
  const row = rows.find((candidate) => candidate.id === assignmentId);
  if (!row) throw new AppError("NOT_FOUND", "Atribuição não encontrada.");
  return (await buildAssignmentViews(deps.db, [row], { now, today, viewer: "trainer" }))[0]!;
}

function addDays(isoDay: string, days: number): string {
  const date = new Date(`${isoDay}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
