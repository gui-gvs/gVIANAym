"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { formatDay, todayIso, workoutKeys } from "@/ui/patterns/workouts/workout-query";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { AssignmentView, WorkoutItemView } from "@/shared/contracts/workouts";

const displayLabels = {
  awaiting_start_choice: "Escolha o dia de início",
  scheduled: "Programado",
  pending: "Pendente",
  in_progress: "Em andamento",
  completed: "Realizado",
  not_done: "Não realizado",
} as const;

function formatElapsed(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Execução do treino pelo aluno. O cronômetro mostra o valor calculado pelo
 * servidor e avança localmente só enquanto o treino estiver rodando.
 */
export function WorkoutExecution({ assignmentId }: { assignmentId: string }) {
  const ready = useHydrated();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [clock, setClock] = useState(() => Date.now());

  const query = useQuery({
    queryKey: workoutKeys.studentAssignments,
    queryFn: () => apiRequest<{ assignments: AssignmentView[] }>("/me/assignments"),
  });
  const assignment = query.data?.assignments.find((candidate) => candidate.id === assignmentId);
  const running = assignment?.execution?.status === "running";

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  async function act(path: string, method: "POST" | "PUT", body: unknown = {}) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(path, { method, body });
      await queryClient.invalidateQueries({ queryKey: workoutKeys.studentAssignments });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Não foi possível concluir a ação.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready || query.isPending) return <LoadingState title="Carregando treino…" />;
  if (query.isError) return <ErrorState title="Não foi possível carregar o treino." />;
  if (!assignment) {
    return (
      <EmptyState
        title="Treino não encontrado"
        description="Ele pode ter sido removido ou não pertencer à sua conta."
        action={<Link href="/aluno/treinos">Voltar aos treinos</Link>}
      />
    );
  }

  const execution = assignment.execution;
  const elapsedBase = execution?.elapsedSeconds ?? 0;
  const elapsed =
    running && query.dataUpdatedAt
      ? elapsedBase + Math.max(0, Math.floor((clock - query.dataUpdatedAt) / 1000))
      : elapsedBase;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{assignment.workoutName}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <Badge>{displayLabels[assignment.displayStatus]}</Badge>
            <Badge>
              {assignment.scheduleKind === "fixed_period" ? "Período fixo" : "Início flexível"}
            </Badge>
          </div>
          <p className="text-muted-foreground">
            {assignment.scheduleKind === "fixed_period"
              ? `Período de ${formatDay(assignment.periodStart)} a ${formatDay(assignment.periodEnd)}.`
              : assignment.chosenStartDate
                ? `Início escolhido: ${formatDay(assignment.chosenStartDate)}.`
                : `Escolha o início entre ${formatDay(assignment.periodStart)} e ${formatDay(assignment.periodEnd)}.`}
          </p>
          <FormAlert message={error} />

          {assignment.displayStatus === "awaiting_start_choice" ? (
            <ChooseStart
              min={todayIso()}
              max={assignment.periodEnd}
              busy={busy}
              onChoose={(date) =>
                act(`/me/assignments/${assignment.id}/start-date`, "POST", { date })
              }
            />
          ) : null}

          {assignment.displayStatus === "pending" && assignment.status === "scheduled" ? (
            <Button
              type="button"
              disabled={busy}
              onClick={() => act(`/me/assignments/${assignment.id}/execution`, "POST")}
            >
              Iniciar treino
            </Button>
          ) : null}

          {execution && execution.status !== "finished" ? (
            <div className="flex flex-wrap items-center gap-4 rounded-md border p-3">
              <p className="font-mono text-2xl" aria-live="off" data-testid="cronometro">
                {formatElapsed(elapsed)}
              </p>
              <p className="text-muted-foreground">{running ? "Rodando" : "Pausado"}</p>
              {running ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => act(`/me/assignments/${assignment.id}/execution/pause`, "POST")}
                >
                  Pausar
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => act(`/me/assignments/${assignment.id}/execution/resume`, "POST")}
                >
                  Retomar
                </Button>
              )}
            </div>
          ) : null}

          {execution?.status === "finished" ? (
            <p role="status">
              Treino realizado em {formatElapsed(execution.elapsedSeconds)} (sem as pausas).
            </p>
          ) : null}
        </CardContent>
      </Card>

      {execution && execution.status !== "finished" ? (
        <LoadsForm
          assignment={assignment}
          busy={busy}
          onSave={(loads) =>
            act(`/me/assignments/${assignment.id}/execution/loads`, "PUT", { loads })
          }
          onFinish={() => act(`/me/assignments/${assignment.id}/execution/finish`, "POST")}
        />
      ) : null}

      <ol className="space-y-3">
        {assignment.items.map((item, index) => (
          <li key={item.id} className="rounded-md border p-3 text-sm">
            <p className="font-medium">
              {index + 1}. {item.exerciseName}
            </p>
            <p className="text-muted-foreground">
              {item.sets} séries{item.reps ? ` de ${item.reps}` : ""} · descanso {item.restSeconds}{" "}
              s{item.loadKg !== null ? ` · carga sugerida ${item.loadKg} kg` : ""}
            </p>
            {item.notes ? <p className="mt-1">Observação do personal: {item.notes}</p> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

function ChooseStart({
  min,
  max,
  busy,
  onChoose,
}: {
  min: string;
  max: string;
  busy: boolean;
  onChoose: (date: string) => void;
}) {
  const [date, setDate] = useState(min);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onChoose(date);
      }}
    >
      <FormField id="start-date" label={`Dia de início (até ${formatDay(max)})`}>
        <Input
          id="start-date"
          type="date"
          min={min}
          max={max}
          value={date}
          onChange={(event) => setDate(event.target.value)}
          required
        />
      </FormField>
      <Button type="submit" disabled={busy}>
        Escolher dia
      </Button>
    </form>
  );
}

function LoadsForm({
  assignment,
  busy,
  onSave,
  onFinish,
}: {
  assignment: AssignmentView;
  busy: boolean;
  onSave: (loads: { itemId: string; setNumber: number; loadKg: number }[]) => void;
  onFinish: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const key = (itemId: string, setNumber: number) => `${itemId}:${setNumber}`;

  function collect() {
    const loads: { itemId: string; setNumber: number; loadKg: number }[] = [];
    for (const item of assignment.items) {
      for (let setNumber = 0; setNumber <= item.sets; setNumber += 1) {
        const raw = values[key(item.id, setNumber)];
        if (raw !== undefined && raw.trim() !== "") {
          loads.push({ itemId: item.id, setNumber, loadKg: Number(raw) });
        }
      }
    }
    return loads;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cargas utilizadas</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="text-muted-foreground">
          Informe uma carga geral por exercício ou uma carga para cada série (kg).
        </p>
        {assignment.items.map((item: WorkoutItemView) => (
          <fieldset key={item.id} className="space-y-2 rounded-md border p-3">
            <legend className="px-1 font-medium">{item.exerciseName}</legend>
            <FormField id={`geral-${item.id}`} label="Carga geral (kg)">
              <Input
                id={`geral-${item.id}`}
                type="number"
                min={0}
                step="0.5"
                value={values[key(item.id, 0)] ?? ""}
                onChange={(event) =>
                  setValues({ ...values, [key(item.id, 0)]: event.target.value })
                }
              />
            </FormField>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Array.from({ length: item.sets }, (_, index) => index + 1).map((setNumber) => (
                <FormField
                  key={setNumber}
                  id={`serie-${item.id}-${setNumber}`}
                  label={`Série ${setNumber} (kg)`}
                >
                  <Input
                    id={`serie-${item.id}-${setNumber}`}
                    type="number"
                    min={0}
                    step="0.5"
                    value={values[key(item.id, setNumber)] ?? ""}
                    onChange={(event) =>
                      setValues({ ...values, [key(item.id, setNumber)]: event.target.value })
                    }
                  />
                </FormField>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy || collect().length === 0}
            onClick={() => onSave(collect())}
          >
            Salvar cargas
          </Button>
          <Button type="button" disabled={busy} onClick={onFinish}>
            Marcar treino como realizado
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
