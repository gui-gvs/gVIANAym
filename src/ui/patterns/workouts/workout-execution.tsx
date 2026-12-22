"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { formatDay, todayIso, workoutKeys } from "@/ui/patterns/workouts/workout-query";
import { cn } from "@/shared/lib/utils";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { AssignmentView, ExecutionView, WorkoutItemView } from "@/shared/contracts/workouts";

const displayLabels = {
  awaiting_start_choice: "Escolha o dia de início",
  scheduled: "Programado",
  pending: "Pendente",
  in_progress: "Em andamento",
  completed: "Realizado",
  not_done: "Não realizado",
} as const;

type LoadWrite = { itemId: string; setNumber: number; loadKg: number; completed?: boolean };

function formatElapsed(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function parseKg(raw: string): number | null {
  const value = Number(raw.replace(",", "."));
  if (raw.trim() === "" || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100) / 100;
}

/**
 * Execução do treino pelo aluno. Tempo, pausas e registros são calculados e
 * guardados pelo servidor; a tela só mostra e envia as ações do aluno.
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
  useSessionGuard(query.error);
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
      return true;
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Não foi possível concluir a ação.");
      return false;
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
        action={
          <Button asChild variant="outline">
            <Link href="/aluno/treinos">Voltar aos treinos</Link>
          </Button>
        }
      />
    );
  }

  const execution = assignment.execution;
  const elapsedBase = execution?.elapsedSeconds ?? 0;
  const elapsed =
    running && query.dataUpdatedAt
      ? elapsedBase + Math.max(0, Math.floor((clock - query.dataUpdatedAt) / 1000))
      : elapsedBase;

  if (execution?.status === "finished") {
    return <FinishedSummary assignment={assignment} execution={execution} />;
  }

  if (execution) {
    return (
      <SessionView
        assignment={assignment}
        execution={execution}
        elapsed={elapsed}
        running={running}
        busy={busy}
        error={error}
        onPause={() => act(`/me/assignments/${assignment.id}/execution/pause`, "POST")}
        onResume={() => act(`/me/assignments/${assignment.id}/execution/resume`, "POST")}
        onSaveLoads={(loads: LoadWrite[]) =>
          act(`/me/assignments/${assignment.id}/execution/loads`, "PUT", { loads })
        }
        onFinish={() => act(`/me/assignments/${assignment.id}/execution/finish`, "POST")}
      />
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{assignment.workoutName}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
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
              size="lg"
              className="h-12 w-full"
              disabled={busy}
              onClick={() => act(`/me/assignments/${assignment.id}/execution`, "POST")}
            >
              <Play aria-hidden /> Iniciar treino
            </Button>
          ) : null}
        </CardContent>
      </Card>
      <ExerciseList items={assignment.items} />
    </div>
  );
}

function ExerciseList({ items }: { items: WorkoutItemView[] }) {
  return (
    <ol className="space-y-2">
      {items.map((item, index) => (
        <li key={item.id} className="rounded-xl border bg-card p-4 text-sm">
          <p className="font-medium">
            {index + 1}. {item.exerciseName}
          </p>
          <p className="text-muted-foreground">
            {item.sets} séries{item.reps ? ` de ${item.reps}` : ""} · descanso {item.restSeconds} s
            {item.loadKg !== null ? ` · carga sugerida ${item.loadKg} kg` : ""}
          </p>
          {item.notes ? <p className="mt-1">Observação do personal: {item.notes}</p> : null}
        </li>
      ))}
    </ol>
  );
}

function FinishedSummary({
  assignment,
  execution,
}: {
  assignment: AssignmentView;
  execution: ExecutionView;
}) {
  const totalSets = assignment.items.reduce((sum, item) => sum + item.sets, 0);
  const doneSets = execution.loads.filter((load) => load.setNumber > 0 && load.completed).length;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Treino finalizado</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm" role="status">
          <p className="font-mono text-3xl tabular-nums">
            {formatElapsed(execution.elapsedSeconds)}
          </p>
          <p className="text-muted-foreground">
            Tempo efetivo, sem as pausas. {doneSets} de {totalSets} séries concluídas.
          </p>
          <Button asChild className="h-12 w-full">
            <Link href="/aluno/treinos">Voltar aos treinos</Link>
          </Button>
        </CardContent>
      </Card>
      <ExerciseList items={assignment.items} />
    </div>
  );
}

function SessionView({
  assignment,
  execution,
  elapsed,
  running,
  busy,
  error,
  onPause,
  onResume,
  onSaveLoads,
  onFinish,
}: {
  assignment: AssignmentView;
  execution: ExecutionView;
  elapsed: number;
  running: boolean;
  busy: boolean;
  error: string | null;
  onPause: () => void;
  onResume: () => void;
  onSaveLoads: (loads: LoadWrite[]) => Promise<boolean> | void;
  onFinish: () => void;
}) {
  const items = assignment.items;
  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const current = items[Math.min(index, items.length - 1)];

  const totalSets = items.reduce((sum, item) => sum + item.sets, 0);
  const doneSets = execution.loads.filter((load) => load.setNumber > 0 && load.completed).length;
  const percent = totalSets === 0 ? 0 : Math.round((doneSets / totalSets) * 100);

  const savedLoad = (itemId: string, setNumber: number) =>
    execution.loads.find((load) => load.itemId === itemId && load.setNumber === setNumber);

  /** Valor mostrado: rascunho digitado, depois carga salva, depois carga geral, depois a sugerida. */
  function valueOf(item: WorkoutItemView, setNumber: number): string {
    const draft = drafts[`${item.id}:${setNumber}`];
    if (draft !== undefined) return draft;
    const saved = savedLoad(item.id, setNumber);
    if (saved) return String(saved.loadKg);
    const general = savedLoad(item.id, 0);
    if (general) return String(general.loadKg);
    return item.loadKg !== null ? String(item.loadKg) : "";
  }

  function setDraft(item: WorkoutItemView, setNumber: number, value: string) {
    setDrafts((previous) => ({ ...previous, [`${item.id}:${setNumber}`]: value }));
  }

  function saveLoad(item: WorkoutItemView, setNumber: number) {
    const parsed = parseKg(valueOf(item, setNumber));
    if (parsed === null) return;
    const saved = savedLoad(item.id, setNumber);
    if (saved && Number(saved.loadKg) === parsed) return;
    void onSaveLoads([{ itemId: item.id, setNumber, loadKg: parsed }]);
  }

  function toggleSet(item: WorkoutItemView, setNumber: number) {
    const done = savedLoad(item.id, setNumber)?.completed ?? false;
    const parsed = parseKg(valueOf(item, setNumber)) ?? 0;
    void onSaveLoads([{ itemId: item.id, setNumber, loadKg: parsed, completed: !done }]);
  }

  if (!current) {
    return (
      <EmptyState
        title="Treino sem exercícios"
        description="Peça ao personal para adicionar exercícios."
      />
    );
  }

  const isLast = index >= items.length - 1;

  return (
    <div className="mx-auto max-w-md space-y-4 pb-32">
      <header className="flex items-center justify-between gap-3">
        <Link
          href="/aluno/treinos"
          aria-label="Sair da execução"
          className="inline-flex size-10 items-center justify-center rounded-full border"
        >
          <X aria-hidden className="size-4" />
        </Link>
        <div className="min-w-0 text-center">
          <p className="text-[11px] font-semibold tracking-widest text-primary uppercase">
            Sessão em andamento
          </p>
          <p className="truncate text-sm font-medium">{assignment.workoutName}</p>
        </div>
        <span className="w-10 text-right text-xs text-muted-foreground">{percent}%</span>
      </header>

      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full bg-primary transition-all" style={{ width: `${percent}%` }} />
      </div>

      <section className="rounded-2xl border bg-card p-5 text-center">
        <p className="text-[11px] tracking-widest text-muted-foreground uppercase">
          Tempo de treino
        </p>
        <p className="mt-1 font-mono text-5xl font-semibold tabular-nums" data-testid="cronometro">
          {formatElapsed(elapsed)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{running ? "Rodando" : "Pausado"}</p>
        <Button
          type="button"
          variant="outline"
          className="mt-3 h-10"
          disabled={busy}
          onClick={running ? onPause : onResume}
        >
          {running ? (
            <>
              <Pause aria-hidden /> Pausar
            </>
          ) : (
            <>
              <Play aria-hidden /> Retomar
            </>
          )}
        </Button>
      </section>

      <FormAlert message={error} />

      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <div className="space-y-1">
          <p className="text-[11px] tracking-widest text-primary uppercase">
            Exercício {index + 1} de {items.length}
          </p>
          <h2 className="text-xl font-semibold">{current.exerciseName}</h2>
          <p className="text-sm text-muted-foreground">
            {current.sets} séries{current.reps ? ` de ${current.reps}` : ""} · descanso{" "}
            {current.restSeconds} s
          </p>
          {current.notes ? <p className="text-sm">Observação: {current.notes}</p> : null}
        </div>

        <FormField id={`geral-${current.id}`} label="Carga geral (kg)">
          <Input
            id={`geral-${current.id}`}
            inputMode="decimal"
            value={valueOf(current, 0)}
            onChange={(event) => setDraft(current, 0, event.target.value)}
            onBlur={() => saveLoad(current, 0)}
          />
        </FormField>

        <ul className="space-y-2" aria-label="Séries">
          {Array.from({ length: current.sets }, (_, number) => number + 1).map((setNumber) => {
            const done = savedLoad(current.id, setNumber)?.completed ?? false;
            return (
              <li
                key={setNumber}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-3",
                  done && "border-primary/60 bg-primary/10",
                )}
              >
                <span className="w-16 text-sm font-medium">Série {setNumber}</span>
                <div className="flex flex-1 items-center gap-2">
                  <Input
                    className="h-11 text-center text-base"
                    inputMode="decimal"
                    aria-label={`Carga da série ${setNumber} (kg)`}
                    value={valueOf(current, setNumber)}
                    onChange={(event) => setDraft(current, setNumber, event.target.value)}
                    onBlur={() => saveLoad(current, setNumber)}
                  />
                  <span className="text-xs text-muted-foreground">kg</span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={done}
                  aria-label={done ? `Desmarcar série ${setNumber}` : `Concluir série ${setNumber}`}
                  onClick={() => toggleSet(current, setNumber)}
                  className={cn(
                    "inline-flex size-11 items-center justify-center rounded-full border transition-colors disabled:opacity-50",
                    done ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  <Check aria-hidden className="size-5" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <nav
        aria-label="Navegação entre exercícios"
        className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 p-3 backdrop-blur"
      >
        <div className="mx-auto flex max-w-md gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-12 flex-1"
            disabled={index === 0}
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
          >
            <ChevronLeft aria-hidden /> Anterior
          </Button>
          {isLast ? (
            <Button type="button" className="h-12 flex-1" disabled={busy} onClick={onFinish}>
              <Check aria-hidden /> Finalizar treino
            </Button>
          ) : (
            <Button
              type="button"
              className="h-12 flex-1"
              onClick={() => setIndex((value) => Math.min(items.length - 1, value + 1))}
            >
              Próximo <ChevronRight aria-hidden />
            </Button>
          )}
        </div>
      </nav>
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
