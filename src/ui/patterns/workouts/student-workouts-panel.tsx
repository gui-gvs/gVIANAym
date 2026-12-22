"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import {
  assignmentStatusLabels,
  formatDay,
  scheduleLabels,
  workoutKeys,
} from "@/ui/patterns/workouts/workout-query";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { AssignmentView } from "@/shared/contracts/workouts";

/** Treinos recebidos pelo aluno. A execução chega na Etapa 5. */
export function StudentWorkoutsPanel() {
  const ready = useHydrated();
  const router = useRouter();
  const query = useQuery({
    queryKey: workoutKeys.studentAssignments,
    queryFn: async () => {
      try {
        return await apiRequest<{ assignments: AssignmentView[] }>("/me/assignments");
      } catch (cause) {
        if (cause instanceof ApiError && cause.code === "UNAUTHENTICATED")
          router.replace("/entrar");
        throw cause;
      }
    },
  });

  if (!ready || query.isPending) return <LoadingState title="Carregando seus treinos…" />;
  if (query.isError) return <ErrorState title="Não foi possível carregar seus treinos." />;
  if (query.data.assignments.length === 0) {
    return (
      <EmptyState
        title="Nenhum treino programado"
        description="Quando seu personal atribuir um treino, ele aparece aqui."
      />
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {query.data.assignments.map((assignment) => (
        <li key={assignment.id}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{assignment.workoutName}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge>{assignmentStatusLabels[assignment.status]}</Badge>
                <Badge>{scheduleLabels[assignment.scheduleKind]}</Badge>
              </div>
              <p className="text-muted-foreground">
                {assignment.scheduleKind === "flexible_start"
                  ? `Escolha o início entre ${formatDay(assignment.periodStart)} e ${formatDay(assignment.periodEnd)}.`
                  : `Período: ${formatDay(assignment.periodStart)} a ${formatDay(assignment.periodEnd)}.`}
              </p>
              <Link className="font-medium underline" href={`/aluno/treinos/${assignment.id}`}>
                Abrir treino
              </Link>
              <ol className="list-decimal space-y-1 pl-5">
                {assignment.items.map((item) => (
                  <li key={item.id}>
                    {item.exerciseName}: {item.sets} séries
                    {item.reps ? ` de ${item.reps}` : ""}
                    {item.loadKg !== null ? ` · ${item.loadKg} kg` : ""}
                    {item.notes ? (
                      <span className="block text-muted-foreground">{item.notes}</span>
                    ) : null}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
