"use client";

import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Archive, Dumbbell, Plus } from "lucide-react";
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

  const origins: Array<{ value: Filters["scope"]; label: string }> = [
    { value: "", label: "Todos" },
    { value: "central", label: "Biblioteca central" },
    { value: "private", label: "Minha biblioteca" },
  ];
  const total = query.data?.exercises.length ?? 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <section aria-labelledby="lista-exercicios" className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs tracking-widest text-primary uppercase">
              Biblioteca de exercícios
            </p>
            <h2 id="lista-exercicios" className="sr-only">
              Exercícios
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {query.isSuccess
                ? `${total} ${total === 1 ? "exercício" : "exercícios"} encontrados`
                : "Carregando…"}
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Origem dos exercícios"
            className="flex flex-wrap gap-1 rounded-lg border p-1"
          >
            {origins.map((origin) => (
              <button
                key={origin.label}
                type="button"
                role="tab"
                aria-selected={filters.scope === origin.value}
                onClick={() => setFilters({ ...filters, scope: origin.value })}
                className={`h-8 rounded-md px-3 text-sm font-medium transition-colors ${
                  filters.scope === origin.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {origin.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <FormField id="filtro-busca" label="Buscar exercício">
            <Input
              id="filtro-busca"
              type="search"
              value={filters.q}
              onChange={(event) => setFilters({ ...filters, q: event.target.value })}
              placeholder="Buscar exercício pelo nome"
            />
          </FormField>
          <div role="group" aria-label="Grupo muscular" className="flex flex-wrap gap-2">
            {[
              { value: "" as const, label: "Todos os grupos" },
              ...muscleGroupValues.map((value) => ({ value, label: muscleGroupLabels[value] })),
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                aria-pressed={filters.group === chip.value}
                onClick={() => setFilters({ ...filters, group: chip.value })}
                className={`h-8 rounded-full border px-3 text-xs font-medium transition-colors ${
                  filters.group === chip.value
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-white/15 text-muted-foreground hover:border-white/30"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {notice ? (
          <p role="status" className="text-sm text-primary">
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
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {query.data.exercises.map((exercise) => (
              <li key={exercise.id}>
                <article className="flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary/50">
                  <div className="flex h-24 items-center justify-between bg-gradient-to-br from-white/[0.06] to-transparent px-4">
                    <span className="text-[11px] tracking-widest text-muted-foreground uppercase">
                      {exercise.muscleGroupLabel}
                    </span>
                    <span className="flex size-9 items-center justify-center rounded-full border border-white/15 text-primary">
                      <Dumbbell aria-hidden className="size-4" />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold leading-snug">{exercise.name}</h3>
                      <Badge variant="outline" className="shrink-0">
                        {exercise.scope === "central" ? "Central" : "Particular"}
                      </Badge>
                    </div>
                    {exercise.description ? (
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {exercise.description}
                      </p>
                    ) : null}
                    <p className="mt-auto text-xs text-muted-foreground">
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
                      <div className="pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busyId === exercise.id}
                          onClick={() => archive(exercise)}
                        >
                          <Archive aria-hidden /> Arquivar
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="novo-exercicio" className="lg:sticky lg:top-6 lg:self-start">
        <Card>
          <CardHeader>
            <CardTitle id="novo-exercicio" className="text-base">
              Novo exercício particular
            </CardTitle>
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
              <Button type="submit" className="w-full">
                <Plus aria-hidden /> Criar exercício
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
