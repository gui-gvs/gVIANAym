"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { formatDay } from "@/ui/patterns/workouts/workout-query";
import { apiRequest } from "@/shared/http/api-client";
import type { AssignmentView } from "@/shared/contracts/workouts";

export const assignmentStatusText: Record<string, string> = {
  awaiting_start_choice: "Aguardando início",
  scheduled: "Programado",
  pending: "Pendente",
  in_progress: "Em andamento",
  completed: "Realizado",
  not_done: "Não realizado",
};

export function formatElapsedText(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

/** Treinos atribuídos ao aluno, com situação e, depois da finalização, o registro do aluno. */
export function StudentWorkoutsSection({ studentId }: { studentId: string }) {
  const query = useQuery({
    queryKey: ["assignments", "student", studentId],
    queryFn: () =>
      apiRequest<{ assignments: AssignmentView[] }>(`/assignments?studentId=${studentId}`),
  });
  useSessionGuard(query.error);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Treinos atribuídos</CardTitle>
      </CardHeader>
      <CardContent>
        {query.isPending ? (
          <LoadingState title="Carregando treinos…" />
        ) : query.isError ? (
          <ErrorState title="Não foi possível carregar os treinos do aluno." />
        ) : query.data.assignments.length === 0 ? (
          <EmptyState
            title="Nenhum treino atribuído"
            description="Atribua um treino na lista de treinos para o aluno ver aqui."
          />
        ) : (
          <ul className="divide-y">
            {query.data.assignments.map((a) => (
              <li key={a.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate font-medium">{a.workoutName}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.scheduleKind === "fixed_period"
                      ? `Período de ${formatDay(a.periodStart)} a ${formatDay(a.periodEnd)}`
                      : a.chosenStartDate
                        ? `Início em ${formatDay(a.chosenStartDate)}`
                        : `Janela até ${formatDay(a.dueOn)}`}
                    {" · "}
                    {a.items.length} {a.items.length === 1 ? "exercício" : "exercícios"}
                    {a.execution?.status === "finished"
                      ? ` · registrado em ${formatElapsedText(a.execution.elapsedSeconds)}`
                      : ""}
                  </p>
                </div>
                <Badge variant="outline" className="justify-self-start sm:justify-self-end">
                  {assignmentStatusText[a.displayStatus] ?? a.displayStatus}
                </Badge>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-muted-foreground">
          <Link href="/personal/treinos" className="text-primary hover:underline">
            Gerenciar treinos
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
