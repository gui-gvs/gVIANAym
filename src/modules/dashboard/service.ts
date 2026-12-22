import type { Actor } from "@/authorization/actor";
import { requireAuthenticated } from "@/authorization/actor";
import { requireTrainer } from "@/authorization/policies";
import type { AppDeps } from "@/shared/deps";
import type { ChatSummaryView } from "@/shared/contracts/messaging";
import type { GoalView } from "@/shared/contracts/goals";
import type { NoteView } from "@/shared/contracts/messaging";
import type { AssignmentView } from "@/shared/contracts/workouts";
import { listActiveRelationshipsOfStudent } from "@/modules/relationships/repository";
import { listTrainerStudents } from "@/modules/relationships/service";
import { getTrainerReviews } from "@/modules/reviews/service";
import { listMyGoals } from "@/modules/goals/service";
import { listMyNotes, listTrainerChats } from "@/modules/messaging/service";
import { listStudentAssignments, listTrainerAssignments } from "@/modules/workouts/service";

/**
 * Painel inicial (REQUISITOS §19, §20). Todos os números vêm de dados reais e
 * passam pelos mesmos serviços das telas correspondentes, então as permissões
 * valem também aqui.
 */

const OPEN_STATUSES = new Set(["pending", "in_progress", "awaiting_start_choice"]);

export interface TrainerDashboardView {
  activeStudents: number;
  blockedStudents: number;
  openWorkouts: Array<{
    assignmentId: string;
    studentName: string;
    workoutName: string;
    displayStatus: string;
  }>;
  recentChats: ChatSummaryView[];
  review: { average: number | null; count: number };
}

export interface StudentDashboardView {
  openWorkouts: Array<{
    assignmentId: string;
    workoutName: string;
    displayStatus: string;
    dueOn: string;
  }>;
  trainerNames: string[];
  notices: NoteView[];
  goalsInProgress: GoalView[];
}

function openOnly(rows: AssignmentView[]): AssignmentView[] {
  return rows.filter((row) => OPEN_STATUSES.has(row.displayStatus));
}

export async function getTrainerDashboard(
  deps: AppDeps,
  actor: Actor,
): Promise<TrainerDashboardView> {
  const trainer = await requireTrainer(deps.db, actor);
  const students = await listTrainerStudents(deps, actor);
  const assignments = openOnly(await listTrainerAssignments(deps, actor));
  const chats = await listTrainerChats(deps, actor);
  const review = await getTrainerReviews(deps, actor, trainer.userId);

  return {
    activeStudents: students.length,
    blockedStudents: students.filter((s) => s.blocked).length,
    openWorkouts: assignments.slice(0, 8).map((a) => ({
      assignmentId: a.id,
      studentName: a.studentName,
      workoutName: a.workoutName,
      displayStatus: a.displayStatus,
    })),
    recentChats: chats.filter((c) => c.lastMessageAt !== null).slice(0, 5),
    review: review.summary,
  };
}

export async function getStudentDashboard(
  deps: AppDeps,
  actor: Actor,
): Promise<StudentDashboardView> {
  const ator = requireAuthenticated(actor);
  const assignments = openOnly(await listStudentAssignments(deps, actor));
  const trainers = await listActiveRelationshipsOfStudent(deps.db, ator.userId);
  const notices = (await listMyNotes(deps, actor)).slice(0, 3);
  const goals = (await listMyGoals(deps, actor)).filter((g) => g.status === "in_progress");

  return {
    openWorkouts: assignments.slice(0, 8).map((a) => ({
      assignmentId: a.id,
      workoutName: a.workoutName,
      displayStatus: a.displayStatus,
      dueOn: a.dueOn,
    })),
    trainerNames: trainers.map((t) => t.trainerName ?? "Personal"),
    notices,
    goalsInProgress: goals.slice(0, 5),
  };
}
