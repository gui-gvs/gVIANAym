"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Copy, Dumbbell, Library, Plus, Search, Archive, ArrowUpRight } from "lucide-react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { workoutKeys } from "@/ui/patterns/workouts/workout-query";
import { cn } from "@/shared/lib/utils";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { WorkoutView } from "@/shared/contracts/workouts";

type Status = "active" | "archived";

/** Lista de treinos do personal, com busca, abertura, duplicação e arquivamento. */
export function WorkoutsPanel() {
  const ready = useHydrated();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>("active");
  const [search, setSearch] = useState("");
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

  const workouts = useMemo(() => query.data?.workouts ?? [], [query.data]);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return workouts;
    return workouts.filter(
      (w) =>
        w.name.toLowerCase().includes(term) || (w.description ?? "").toLowerCase().includes(term),
    );
  }, [workouts, search]);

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-widest text-primary uppercase">Programação de treinos</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {workouts.length} {status === "active" ? "treinos ativos" : "treinos arquivados"}
            {status === "active" ? " · crie, edite e atribua aos alunos" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/personal/biblioteca">
              <Library aria-hidden /> Exercícios
            </Link>
          </Button>
          <Button asChild>
            <Link href="/personal/treinos/novo">
              <Plus aria-hidden /> Criar treino
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative max-w-md flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Buscar treino por nome ou objetivo"
            placeholder="Buscar treino por nome ou objetivo"
            className="pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div
          role="tablist"
          aria-label="Situação dos treinos"
          className="flex gap-1 rounded-lg border p-1"
        >
          {(["active", "archived"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={status === value}
              onClick={() => setStatus(value)}
              className={cn(
                "h-8 rounded-md px-3 text-sm font-medium transition-colors",
                status === value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {value === "active" ? "Ativos" : "Arquivados"}
            </button>
          ))}
        </div>
      </div>

      <FormAlert message={error} />
      {notice ? (
        <p role="status" className="text-sm text-primary">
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
      ) : workouts.length === 0 ? (
        <EmptyState
          title={status === "active" ? "Nenhum treino ativo" : "Nenhum treino arquivado"}
          description="Crie um treino com exercícios da biblioteca."
        />
      ) : visible.length === 0 ? (
        <EmptyState title="Nenhum treino encontrado" description="Ajuste a busca." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((workout) => {
            const totalSets = workout.items.reduce((sum, item) => sum + item.sets, 0);
            return (
              <li key={workout.id}>
                <Card className="h-full transition-colors hover:border-primary/50">
                  <CardContent className="flex h-full flex-col gap-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[11px] tracking-widest text-muted-foreground uppercase">
                        Meu treino
                      </span>
                      <Badge variant="outline">
                        {workout.status === "archived" ? "Arquivado" : "Ativo"}
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-lg font-semibold leading-snug">{workout.name}</h2>
                      {workout.description ? (
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {workout.description}
                        </p>
                      ) : null}
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="flex items-center gap-2">
                        <Dumbbell aria-hidden className="size-4 text-primary" />
                        <span>
                          {workout.items.length}{" "}
                          {workout.items.length === 1 ? "exercício" : "exercícios"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="tabular-nums">{totalSets}</span> séries no total
                      </div>
                    </div>
                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-4">
                      <Button asChild size="sm">
                        <Link href={`/personal/treinos/${workout.id}`}>
                          Abrir <ArrowUpRight aria-hidden />
                        </Link>
                      </Button>
                      {workout.status === "active" ? (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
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
                            <Copy aria-hidden /> Duplicar
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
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
                            <Archive aria-hidden /> Arquivar
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
