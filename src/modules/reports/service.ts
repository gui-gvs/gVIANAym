import type { Actor } from "@/authorization/actor";
import { recordAudit } from "@/modules/audit/service";
import { requireAuthenticated } from "@/authorization/actor";
import { assertTrainerCanAccessStudent, requireTrainer } from "@/authorization/policies";
import {
  findUserPublicName,
  listActiveRelationshipsOfTrainer,
} from "@/modules/relationships/repository";
import { listStudentMeasurements, listMyMeasurements } from "@/modules/evolution/service";
import { listMyGoals, listStudentGoalsForTrainer } from "@/modules/goals/service";
import { listMyNotes, listTrainerNotesFor } from "@/modules/messaging/service";
import { listStudentAssignments, listTrainerAssignments } from "@/modules/workouts/service";
import { listPublicReviews } from "@/modules/reviews/repository";
import { toCsv, type CsvCell } from "@/modules/reports/csv";
import { renderStudentReport } from "@/modules/reports/pdf";
import type { StudentExportKind } from "@/shared/contracts/reports";
import type { AssignmentView } from "@/shared/contracts/workouts";
import type { MeasurementView } from "@/shared/contracts/evolution";
import type { GoalView } from "@/shared/contracts/goals";
import type { NoteView } from "@/shared/contracts/messaging";
import type { AppDeps } from "@/shared/deps";

/**
 * Relatórios e exportações (REQUISITOS §17, §18, regra 10).
 *
 * Regras de permissão, iguais às de leitura:
 * - Personal exporta dados de aluno só com vínculo ativo. Treinos são os do
 *   próprio personal, como na lista de treinos (ADR-0017).
 * - Aluno exporta somente os próprios dados.
 * - Avaliações exportadas são só as recebidas pelo próprio personal.
 */

export interface StudentReportData {
  studentName: string | null;
  studentUsername: string | null;
  trainerName: string | null;
  generatedOn: string;
  frequency: FrequencySummary;
  workouts: AssignmentView[];
  measurements: MeasurementView[];
  goals: GoalView[];
  notes: NoteView[];
}

export interface FrequencySummary {
  total: number;
  completed: number;
  notDone: number;
  pending: number;
  /** Percentual de realizados entre os já encerrados (realizados + não realizados). */
  rate: number | null;
}

function summarizeFrequency(workouts: AssignmentView[]): FrequencySummary {
  const completed = workouts.filter((w) => w.displayStatus === "completed").length;
  const notDone = workouts.filter((w) => w.displayStatus === "not_done").length;
  const closed = completed + notDone;
  return {
    total: workouts.length,
    completed,
    notDone,
    pending: workouts.length - closed,
    rate: closed === 0 ? null : Math.round((completed / closed) * 100),
  };
}

const today = (deps: AppDeps) => deps.clock().toISOString().slice(0, 10);

/** Dados do aluno para o relatório, respeitando o escopo de quem consulta. */
export async function loadStudentReportData(
  deps: AppDeps,
  actor: Actor,
  studentId?: string,
): Promise<StudentReportData> {
  const db = deps.db;
  const generatedOn = today(deps);

  const ator = requireAuthenticated(actor);
  const isTrainerView = studentId !== undefined && studentId !== ator.userId;

  if (isTrainerView) {
    const trainer = await requireTrainer(db, actor);
    await assertTrainerCanAccessStudent(db, trainer.userId, studentId);
    const workouts = await listTrainerAssignments(deps, actor, studentId);
    const student = await findUserPublicName(db, studentId);
    const me = await findUserPublicName(db, trainer.userId);
    return {
      studentName: student?.fullName ?? null,
      studentUsername: student?.username ?? null,
      trainerName: me?.fullName ?? null,
      generatedOn,
      frequency: summarizeFrequency(workouts),
      workouts,
      measurements: await listStudentMeasurements(deps, actor, studentId),
      goals: await listStudentGoalsForTrainer(deps, actor, studentId),
      notes: await listTrainerNotesFor(deps, actor, studentId),
    };
  }

  const me = await findUserPublicName(db, ator.userId);
  const workouts = await listStudentAssignments(deps, actor);
  return {
    studentName: me?.fullName ?? null,
    studentUsername: me?.username ?? null,
    trainerName: null,
    generatedOn,
    frequency: summarizeFrequency(workouts),
    workouts,
    measurements: await listMyMeasurements(deps, actor),
    goals: await listMyGoals(deps, actor),
    notes: await listMyNotes(deps, actor),
  };
}

function workoutRows(workouts: AssignmentView[]): CsvCell[][] {
  return workouts.map((w) => [
    w.workoutName,
    w.periodStart,
    w.periodEnd,
    w.chosenStartDate,
    w.displayStatus,
    w.execution?.finishedAt ? w.execution.finishedAt.slice(0, 10) : null,
    w.execution ? Math.round(w.execution.elapsedSeconds / 60) : null,
  ]);
}

const WORKOUT_HEADERS = [
  "Treino",
  "Início do período",
  "Fim do período",
  "Início escolhido",
  "Status",
  "Concluído em",
  "Tempo (min)",
];

const MEASURE_HEADERS = [
  "Data",
  "Peso (kg)",
  "Altura (cm)",
  "Peitoral (cm)",
  "Cintura (cm)",
  "Quadril (cm)",
  "Braço (cm)",
  "Coxa (cm)",
];

function measurementRows(measurements: MeasurementView[]): CsvCell[][] {
  return measurements.map((m) => [
    m.recordedOn,
    m.weightKg,
    m.heightCm,
    m.chestCm,
    m.waistCm,
    m.hipCm,
    m.armCm,
    m.thighCm,
  ]);
}

/** CSV de uma exportação do aluno (própria ou do personal com vínculo ativo). */
export async function exportStudentCsv(
  deps: AppDeps,
  actor: Actor,
  kind: StudentExportKind,
  studentId?: string,
): Promise<string> {
  const data = await loadStudentReportData(deps, actor, studentId);
  await auditExport(deps, actor, `student.${kind}`, studentId);
  switch (kind) {
    case "workouts":
      return toCsv(WORKOUT_HEADERS, workoutRows(data.workouts));
    case "measurements":
      return toCsv(MEASURE_HEADERS, measurementRows(data.measurements));
    case "goals":
      return toCsv(
        [
          "Meta",
          "Tipo",
          "Início",
          "Prazo",
          "Progresso (%)",
          "Status",
          "Responsável",
          "Compartilhada",
        ],
        data.goals.map((g) => [
          g.name,
          g.kind === "personal" ? "Pessoal" : "Do personal",
          g.startDate,
          g.dueDate,
          g.progress,
          g.status,
          g.responsible === "student" ? "Aluno" : "Personal",
          g.kind === "personal" ? (g.sharedWithTrainers ? "Sim" : "Não") : null,
        ]),
      );
    case "frequency": {
      const f = data.frequency;
      return toCsv(
        [
          "Total de treinos",
          "Realizados",
          "Não realizados",
          "Pendentes",
          "Percentual de realização (%)",
        ],
        [[f.total, f.completed, f.notDone, f.pending, f.rate]],
      );
    }
  }
}

/** Registra a exportação na trilha de auditoria (sem conteúdo, só o tipo e o alvo). */
async function auditExport(
  deps: AppDeps,
  actor: Actor,
  kind: string,
  studentId: string | null | undefined,
): Promise<void> {
  const ator = requireAuthenticated(actor);
  await recordAudit(
    deps.db,
    {
      actorId: ator.userId,
      action: "export.generated",
      targetType: "export",
      targetId: studentId ?? null,
      metadata: { kind },
    },
    deps.clock(),
  );
}

/** Lista de alunos com vínculo ativo do personal. */
export async function exportTrainerStudentsCsv(deps: AppDeps, actor: Actor): Promise<string> {
  const trainer = await requireTrainer(deps.db, actor);
  await auditExport(deps, actor, "trainer.students", null);
  const rows = await listActiveRelationshipsOfTrainer(deps.db, trainer.userId);
  return toCsv(
    ["Aluno", "Usuário", "Vínculo iniciado em", "Bloqueado"],
    rows.map((r) => [
      r.studentName,
      r.studentUsername,
      r.startedAt.toISOString().slice(0, 10),
      "Não",
    ]),
  );
}

/** Avaliações recebidas pelo personal. */
export async function exportTrainerReviewsCsv(deps: AppDeps, actor: Actor): Promise<string> {
  const trainer = await requireTrainer(deps.db, actor);
  await auditExport(deps, actor, "trainer.reviews", null);
  const rows = await listPublicReviews(deps.db, trainer.userId);
  return toCsv(
    ["Data", "Nota", "Comentário", "Resposta do personal", "Data da resposta"],
    rows.map((r) => [
      r.createdAt.toISOString().slice(0, 10),
      r.rating,
      r.comment,
      r.replyBody,
      r.repliedAt ? r.repliedAt.toISOString().slice(0, 10) : null,
    ]),
  );
}

/** PDF do aluno: próprio (sem studentId) ou do personal com vínculo ativo. */
export async function exportStudentPdf(
  deps: AppDeps,
  actor: Actor,
  studentId?: string,
): Promise<Uint8Array> {
  const data = await loadStudentReportData(deps, actor, studentId);
  await auditExport(deps, actor, "student.report_pdf", studentId);
  return renderStudentReport(data);
}
