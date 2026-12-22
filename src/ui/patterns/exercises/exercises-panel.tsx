"use client";

import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import {
  muscleGroupLabels,
  muscleGroupValues,
  type ExerciseView,
  type MuscleGroup,
} from "@/shared/contracts/exercises";

const exercisesKey = ["exercises"] as const;

type Filters = { group: "" | MuscleGroup; scope: "" | "central" | "private"; q: string };

/** Biblioteca do personal: filtros, criação de exercício particular e arquivamento. */
export function ExercisesPanel() {
  const ready = useHydrated();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<Filters>({ group: "", scope: "", q: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const params = new URLSearchParams();
  if (filters.group) params.set("group", filters.group);
  if (filters.scope) params.set("scope", filters.scope);
  if (filters.q.trim()) params.set("q", filters.q.trim());

  const query = useQuery({
    queryKey: [...exercisesKey, params.toString()],
    queryFn: async () => {
      try {
        return await apiRequest<{ exercises: ExerciseView[] }>(
          `/exercises${params.toString() ? `?${params}` : ""}`,
        );
      } catch (error) {
        if (error instanceof ApiError && error.code === "UNAUTHENTICATED") {
          router.replace("/entrar");
        }
        throw error;
      }
    },
  });

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: exercisesKey });
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setNotice(null);
    const data = new FormData(event.currentTarget);
    const sets = String(data.get("defaultSets") ?? "").trim();
    const rest = String(data.get("defaultRestSeconds") ?? "").trim();
    try {
      await apiRequest<ExerciseView>("/exercises", {
        method: "POST",
        body: {
          name: String(data.get("name") ?? ""),
          description: String(data.get("description") ?? ""),
          muscleGroup: String(data.get("muscleGroup") ?? ""),
          defaultSets: sets === "" ? null : Number(sets),
          defaultReps: String(data.get("defaultReps") ?? ""),
          defaultRestSeconds: rest === "" ? null : Number(rest),
        },
      });
      event.currentTarget.reset();
      setNotice("Exercício criado na sua biblioteca.");
      await refresh();
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : "Não foi possível criar o exercício.",
      );
    }
  }

  async function archive(exercise: ExerciseView) {
    if (!window.confirm(`Arquivar "${exercise.name}"? Treinos existentes continuam com ele.`))
      return;
    setBusyId(exercise.id);
    setNotice(null);
    try {
      await apiRequest(`/exercises/${exercise.id}`, { method: "DELETE" });
      setNotice("Exercício arquivado.");
      await refresh();
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : "Não foi possível arquivar.");
    } finally {
      setBusyId(null);
    }
  }

  const selectClass =
    "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section aria-labelledby="lista-exercicios" className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField id="filtro-busca" label="Buscar por nome">
            <Input
              id="filtro-busca"
              value={filters.q}
              onChange={(event) => setFilters({ ...filters, q: event.target.value })}
              placeholder="Ex.: supino"
            />
          </FormField>
          <FormField id="filtro-grupo" label="Grupo muscular">
            <select
              id="filtro-grupo"
              className={selectClass}
              value={filters.group}
              onChange={(event) =>
                setFilters({ ...filters, group: event.target.value as Filters["group"] })
              }
            >
              <option value="">Todos</option>
              {muscleGroupValues.map((value) => (
                <option key={value} value={value}>
                  {muscleGroupLabels[value]}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="filtro-origem" label="Origem">
            <select
              id="filtro-origem"
              className={selectClass}
              value={filters.scope}
              onChange={(event) =>
                setFilters({ ...filters, scope: event.target.value as Filters["scope"] })
              }
            >
              <option value="">Todas</option>
              <option value="central">Biblioteca central</option>
              <option value="private">Particulares</option>
            </select>
          </FormField>
        </div>

        <h2 id="lista-exercicios" className="text-lg font-semibold">
          Exercícios
        </h2>
        {notice ? (
          <p role="status" className="text-sm">
            {notice}
          </p>
        ) : null}
        {formError ? <FormAlert message={formError} /> : null}

        {!ready || query.isPending ? (
          <LoadingState title="Carregando exercícios…" />
        ) : query.isError ? (
          <ErrorState
            title="Não foi possível carregar a biblioteca."
            action={
              <Button type="button" variant="outline" onClick={() => query.refetch()}>
                Tentar novamente
              </Button>
            }
          />
        ) : query.data.exercises.length === 0 ? (
          <EmptyState
            title="Nenhum exercício encontrado"
            description="Ajuste os filtros ou crie um exercício particular."
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {query.data.exercises.map((exercise) => (
              <li key={exercise.id}>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">{exercise.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex flex-wrap gap-2">
                      <Badge>{exercise.muscleGroupLabel}</Badge>
                      <Badge>{exercise.scope === "central" ? "Central" : "Particular"}</Badge>
                      {exercise.isDemo ? <Badge>Demonstração</Badge> : null}
                    </div>
                    {exercise.description ? (
                      <p className="text-muted-foreground">{exercise.description}</p>
                    ) : null}
                    <p className="text-muted-foreground">
                      {[
                        exercise.defaultSets ? `${exercise.defaultSets} séries` : null,
                        exercise.defaultReps ? `${exercise.defaultReps} repetições` : null,
                        exercise.defaultRestSeconds !== null
                          ? `descanso ${exercise.defaultRestSeconds} s`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {exercise.canEdit ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId === exercise.id}
                        onClick={() => archive(exercise)}
                      >
                        Arquivar
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="novo-exercicio">
        <Card>
          <CardHeader>
            <CardTitle id="novo-exercicio">Novo exercício particular</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={handleCreate} noValidate>
              <FormField id="ex-nome" label="Nome">
                <Input id="ex-nome" name="name" required maxLength={120} />
              </FormField>
              <FormField id="ex-grupo" label="Grupo muscular">
                <select
                  id="ex-grupo"
                  name="muscleGroup"
                  className={selectClass}
                  required
                  defaultValue="chest"
                >
                  {muscleGroupValues.map((value) => (
                    <option key={value} value={value}>
                      {muscleGroupLabels[value]}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="ex-descricao" label="Descrição (opcional)">
                <textarea
                  id="ex-descricao"
                  name="description"
                  rows={3}
                  className="w-full rounded-md border border-input bg-background p-3 text-sm"
                />
              </FormField>
              <div className="grid grid-cols-3 gap-3">
                <FormField id="ex-series" label="Séries">
                  <Input id="ex-series" name="defaultSets" type="number" min={1} max={20} />
                </FormField>
                <FormField id="ex-reps" label="Repetições">
                  <Input id="ex-reps" name="defaultReps" maxLength={20} placeholder="8-10" />
                </FormField>
                <FormField id="ex-descanso" label="Descanso (s)">
                  <Input
                    id="ex-descanso"
                    name="defaultRestSeconds"
                    type="number"
                    min={0}
                    max={600}
                  />
                </FormField>
              </div>
              <Button type="submit">Criar exercício</Button>
            </form>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
