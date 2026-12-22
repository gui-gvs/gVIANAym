"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { workoutKeys } from "@/ui/patterns/workouts/workout-query";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { WorkoutView } from "@/shared/contracts/workouts";

/** Lista de treinos do personal, com duplicar e arquivar. */
export function WorkoutsPanel() {
  const ready = useHydrated();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: [...workoutKeys.list, status],
    queryFn: async () => {
      try {
        return await apiRequest<{ workouts: WorkoutView[] }>(`/workouts?status=${status}`);
      } catch (cause) {
        if (cause instanceof ApiError && cause.code === "UNAUTHENTICATED")
          router.replace("/entrar");
        throw cause;
      }
    },
  });

  async function run(id: string, action: () => Promise<unknown>, success: string) {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      await queryClient.invalidateQueries({ queryKey: workoutKeys.list });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Não foi possível concluir a ação.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist" aria-label="Situação dos treinos">
          {(["active", "archived"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              role="tab"
              aria-selected={status === value}
              variant={status === value ? "default" : "outline"}
              size="sm"
              onClick={() => setStatus(value)}
            >
              {value === "active" ? "Ativos" : "Arquivados"}
            </Button>
          ))}
        </div>
        <Button asChild>
          <Link href="/personal/treinos/novo">Novo treino</Link>
        </Button>
      </div>

      <FormAlert message={error} />
      {notice ? (
        <p role="status" className="text-sm">
          {notice}
        </p>
      ) : null}

      {!ready || query.isPending ? (
        <LoadingState title="Carregando treinos…" />
      ) : query.isError ? (
        <ErrorState
          title="Não foi possível carregar os treinos."
          action={
            <Button type="button" variant="outline" onClick={() => query.refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : query.data.workouts.length === 0 ? (
        <EmptyState
          title={status === "active" ? "Nenhum treino ativo" : "Nenhum treino arquivado"}
          description="Crie um treino com exercícios da biblioteca."
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {query.data.workouts.map((workout) => (
            <li key={workout.id}>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{workout.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex flex-wrap gap-2">
                    <Badge>{workout.items.length} exercícios</Badge>
                    {workout.status === "archived" ? <Badge>Arquivado</Badge> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/personal/treinos/${workout.id}`}>Abrir</Link>
                    </Button>
                    {workout.status === "active" ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId === workout.id}
                          onClick={() =>
                            run(
                              workout.id,
                              () =>
                                apiRequest(`/workouts/${workout.id}/duplicate`, {
                                  method: "POST",
                                  body: {},
                                }),
                              "Treino duplicado.",
                            )
                          }
                        >
                          Duplicar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId === workout.id}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Arquivar "${workout.name}"? Atribuições existentes continuam.`,
                              )
                            ) {
                              run(
                                workout.id,
                                () => apiRequest(`/workouts/${workout.id}`, { method: "DELETE" }),
                                "Treino arquivado.",
                              );
                            }
                          }}
                        >
                          Arquivar
                        </Button>
                      </>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
