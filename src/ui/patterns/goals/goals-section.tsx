"use client";

import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { useState, type FormEvent } from "react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { GoalView } from "@/shared/contracts/goals";

const statusLabels: Record<GoalView["status"], string> = {
  in_progress: "Em andamento",
  achieved: "Concluída",
  cancelled: "Cancelada",
};

const responsibleLabels: Record<GoalView["responsible"], string> = {
  student: "Aluno",
  trainer: "Personal",
};

type Mode = { kind: "student" } | { kind: "trainer"; studentId: string };

function keyOf(mode: Mode) {
  return mode.kind === "student"
    ? ["me", "goals"]
    : ["trainer", "students", mode.studentId, "goals"];
}

function pathOf(mode: Mode) {
  return mode.kind === "student" ? "/me/goals" : `/trainer/students/${mode.studentId}/goals`;
}

function messageOf(cause: unknown): string {
  return cause instanceof ApiError ? cause.message : "Não foi possível salvar. Tente novamente.";
}

/** Seção de metas: pessoais do aluno, ou metas do aluno vistas pelo personal (REQUISITOS §13). */
export function GoalsSection({ mode }: { mode: Mode }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: keyOf(mode),
    queryFn: () => apiRequest<{ goals: GoalView[] }>(pathOf(mode)),
  });
  useSessionGuard(query.error);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Metas</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <GoalForm
          mode={mode}
          onCreated={() => queryClient.invalidateQueries({ queryKey: keyOf(mode) })}
        />
        {query.isPending ? (
          <LoadingState title="Carregando metas…" />
        ) : query.isError ? (
          <ErrorState
            action={
              <Button variant="outline" onClick={() => query.refetch()}>
                Tentar novamente
              </Button>
            }
          />
        ) : query.data.goals.length === 0 ? (
          <EmptyState title="Nenhuma meta cadastrada" description="Crie a primeira meta acima." />
        ) : (
          <ul className="flex flex-col gap-4">
            {query.data.goals.map((goal) => (
              <GoalRow
                key={goal.id}
                goal={goal}
                onSaved={() => queryClient.invalidateQueries({ queryKey: keyOf(mode) })}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function GoalForm({ mode, onCreated }: { mode: Mode; onCreated: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [shared, setShared] = useState(false);
  const [responsible, setResponsible] = useState<"student" | "trainer">("student");

  const create = useMutation({
    mutationFn: async () => {
      const body =
        mode.kind === "student"
          ? { name, description: null, startDate, dueDate, sharedWithTrainers: shared }
          : { name, description: null, startDate, dueDate, responsible };
      await apiRequest(pathOf(mode), { method: "POST", body });
    },
    onSuccess: () => {
      setName("");
      setDueDate("");
      setError(null);
      onCreated();
    },
    onError: (cause) => setError(messageOf(cause)),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dueDate) {
      setError("Informe o prazo da meta.");
      return;
    }
    create.mutate();
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-md border p-4 md:grid-cols-2">
      <div className="md:col-span-2">
        <FormField id="goal-name" label="Nome da meta">
          <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
        </FormField>
      </div>
      <FormField id="goal-start" label="Início">
        <Input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          required
        />
      </FormField>
      <FormField id="goal-due" label="Prazo">
        <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
      </FormField>
      {mode.kind === "student" ? (
        <label className="flex items-center gap-2 text-sm md:col-span-2">
          <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
          Compartilhar com meus personais
        </label>
      ) : (
        <FormField id="goal-responsible" label="Responsável pelo progresso">
          <select
            className="h-9 rounded-md border bg-transparent px-3 text-sm"
            value={responsible}
            onChange={(e) => setResponsible(e.target.value as "student" | "trainer")}
          >
            <option value="student">Aluno</option>
            <option value="trainer">Personal</option>
          </select>
        </FormField>
      )}
      <div className="md:col-span-2">
        <FormAlert message={error} />
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? "Salvando…" : "Criar meta"}
        </Button>
      </div>
    </form>
  );
}

function GoalRow({ goal, onSaved }: { goal: GoalView; onSaved: () => void }) {
  const [progress, setProgress] = useState(goal.progress);
  const [status, setStatus] = useState(goal.status);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () =>
      apiRequest(`/goals/${goal.id}`, { method: "PATCH", body: { progress, status } }),
    onSuccess: () => {
      setError(null);
      onSaved();
    },
    onError: (cause) => setError(messageOf(cause)),
  });

  const toggleShare = useMutation({
    mutationFn: (value: boolean) =>
      apiRequest(`/goals/${goal.id}`, { method: "PATCH", body: { sharedWithTrainers: value } }),
    onSuccess: () => onSaved(),
    onError: (cause) => setError(messageOf(cause)),
  });

  return (
    <li className="flex flex-col gap-3 rounded-md border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{goal.name}</p>
          <p className="text-muted-foreground text-sm">
            {goal.startDate} até {goal.dueDate}
            {goal.kind === "trainer" && goal.trainerName ? ` · criada por ${goal.trainerName}` : ""}
            {goal.kind === "trainer"
              ? ` · responsável: ${responsibleLabels[goal.responsible]}`
              : ""}
          </p>
        </div>
        <div className="flex gap-2">
          {goal.kind === "personal" && goal.sharedWithTrainers ? (
            <Badge>Compartilhada</Badge>
          ) : null}
          <Badge>{statusLabels[goal.status]}</Badge>
        </div>
      </div>

      <div
        className="bg-muted h-2 w-full overflow-hidden rounded"
        role="progressbar"
        aria-valuenow={goal.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Progresso de ${goal.name}`}
      >
        <div className="bg-primary h-full" style={{ width: `${goal.progress}%` }} />
      </div>

      {goal.canUpdateProgress ? (
        <div className="flex flex-wrap items-end gap-3">
          <FormField id={`progress-${goal.id}`} label="Progresso (%)">
            <Input
              type="number"
              min={0}
              max={100}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-28"
            />
          </FormField>
          <FormField id={`status-${goal.id}`} label="Status">
            <select
              className="h-9 rounded-md border bg-transparent px-3 text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value as GoalView["status"])}
            >
              <option value="in_progress">Em andamento</option>
              <option value="achieved">Concluída</option>
              <option value="cancelled">Cancelada</option>
            </select>
          </FormField>
          <Button
            type="button"
            variant="outline"
            onClick={() => save.mutate()}
            disabled={save.isPending}
          >
            Salvar progresso
          </Button>
        </div>
      ) : null}

      {goal.kind === "personal" && goal.canEdit ? (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={goal.sharedWithTrainers}
            onChange={(e) => toggleShare.mutate(e.target.checked)}
          />
          Compartilhar com meus personais
        </label>
      ) : null}

      <FormAlert message={error} />
    </li>
  );
}
