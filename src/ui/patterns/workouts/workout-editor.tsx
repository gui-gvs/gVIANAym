"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { formatDateTime } from "@/ui/patterns/relationships/query-keys";
import {
  addDaysIso,
  assignmentStatusLabels,
  formatDay,
  scheduleLabels,
  todayIso,
  workoutKeys,
} from "@/ui/patterns/workouts/workout-query";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import { ClassAssignForm } from "@/ui/patterns/workouts/class-assign-form";
import type { AssignmentView, WorkoutView } from "@/shared/contracts/workouts";
import type { ExerciseView } from "@/shared/contracts/exercises";
import type { TrainerStudentView } from "@/shared/contracts/relationships";

interface DraftItem {
  key: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroupLabel: string;
  sets: string;
  reps: string;
  restSeconds: string;
  loadKg: string;
  notes: string;
}

const selectClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function toDraft(view: WorkoutView): DraftItem[] {
  return view.items.map((item) => ({
    key: item.id,
    exerciseId: item.exerciseId,
    exerciseName: item.exerciseName,
    muscleGroupLabel: item.muscleGroup,
    sets: String(item.sets),
    reps: item.reps ?? "",
    restSeconds: String(item.restSeconds),
    loadKg: item.loadKg === null ? "" : String(item.loadKg),
    notes: item.notes ?? "",
  }));
}

/** Criação e edição de treino, com atribuição a alunos. */
export function WorkoutEditor({ workoutId }: { workoutId?: string }) {
  const ready = useHydrated();

  const workoutQuery = useQuery({
    queryKey: workoutId ? workoutKeys.detail(workoutId) : ["workouts", "novo"],
    enabled: Boolean(workoutId),
    queryFn: () => apiRequest<WorkoutView>(`/workouts/${workoutId}`),
  });
  const exercisesQuery = useQuery({
    queryKey: ["exercises", "all"],
    queryFn: () => apiRequest<{ exercises: ExerciseView[] }>("/exercises"),
  });
  const studentsQuery = useQuery({
    queryKey: ["trainer", "students"],
    queryFn: () => apiRequest<{ students: TrainerStudentView[] }>("/trainer/students"),
    enabled: Boolean(workoutId),
  });
  const assignmentsQuery = useQuery({
    queryKey: [...workoutKeys.assignments, workoutId],
    enabled: Boolean(workoutId),
    queryFn: () => apiRequest<{ assignments: AssignmentView[] }>("/assignments"),
  });

  if (!ready || (workoutId && workoutQuery.isPending) || exercisesQuery.isPending) {
    return <LoadingState title="Carregando treino…" />;
  }
  if (workoutQuery.isError) {
    return <FormAlert message="Treino não encontrado." />;
  }

  return (
    <WorkoutForm
      key={workoutQuery.data?.id ?? "novo"}
      workoutId={workoutId}
      workout={workoutQuery.data}
      exercises={exercisesQuery.data?.exercises ?? []}
      students={studentsQuery.data?.students ?? []}
      assignments={(assignmentsQuery.data?.assignments ?? []).filter(
        (assignment) => assignment.workoutId === workoutId,
      )}
    />
  );
}

function WorkoutForm({
  workoutId,
  workout,
  exercises,
  students,
  assignments,
}: {
  workoutId?: string;
  workout?: WorkoutView;
  exercises: ExerciseView[];
  students: TrainerStudentView[];
  assignments: AssignmentView[];
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState(workout?.name ?? "");
  const [description, setDescription] = useState(workout?.description ?? "");
  const [items, setItems] = useState<DraftItem[]>(() => (workout ? toDraft(workout) : []));
  const [pickedExercise, setPickedExercise] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const readOnly = workout?.status === "archived";

  function addExercise() {
    const found = exercises.find((exercise) => exercise.id === pickedExercise);
    if (!found) return;
    setItems((current) => [
      ...current,
      {
        key: `${found.id}-${Date.now()}`,
        exerciseId: found.id,
        exerciseName: found.name,
        muscleGroupLabel: found.muscleGroupLabel,
        sets: String(found.defaultSets ?? 3),
        reps: found.defaultReps ?? "",
        restSeconds: String(found.defaultRestSeconds ?? 60),
        loadKg: found.defaultLoadKg === null ? "" : String(found.defaultLoadKg),
        notes: "",
      },
    ]);
    setPickedExercise("");
  }

  function update(key: string, field: keyof DraftItem, value: string) {
    setItems((current) =>
      current.map((item) => (item.key === key ? { ...item, [field]: value } : item)),
    );
  }

  function move(index: number, delta: number) {
    setItems((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    const body = {
      name,
      description,
      items: items.map((item) => ({
        exerciseId: item.exerciseId,
        sets: Number(item.sets),
        reps: item.reps.trim() || null,
        restSeconds: Number(item.restSeconds),
        loadKg: item.loadKg.trim() === "" ? null : Number(item.loadKg),
        notes: item.notes.trim() || null,
      })),
    };
    try {
      if (workoutId) {
        const saved = await apiRequest<WorkoutView>(`/workouts/${workoutId}`, {
          method: "PUT",
          body,
        });
        queryClient.setQueryData(workoutKeys.detail(workoutId), saved);
        setNotice("Treino salvo.");
      } else {
        const created = await apiRequest<WorkoutView>("/workouts", { method: "POST", body });
        await queryClient.invalidateQueries({ queryKey: workoutKeys.list });
        router.replace(`/personal/treinos/${created.id}`);
      }
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Não foi possível salvar o treino.");
    } finally {
      setSaving(false);
    }
  }

  const totalSets = items.reduce((sum, item) => sum + (Number.parseInt(item.sets, 10) || 0), 0);
  const assignedNames = [
    ...new Set(
      assignments
        .filter((a) => a.status === "scheduled" || a.status === "in_progress")
        .map((a) => a.studentName),
    ),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card/60 px-4 py-3">
        <p className="text-sm text-muted-foreground">
          {readOnly
            ? "Treino arquivado: somente leitura."
            : "Monte a sequência, defina séries, repetições e cargas recomendadas."}
        </p>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/personal/treinos">Descartar</Link>
          </Button>
          {readOnly ? null : (
            <Button type="submit" form="workout-form" disabled={saving}>
              {saving ? "Salvando…" : workoutId ? "Salvar treino" : "Criar treino"}
            </Button>
          )}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <form id="workout-form" className="min-w-0 space-y-4" onSubmit={save} noValidate>
          <Card>
            <CardHeader>
              <p className="text-[11px] tracking-widest text-primary uppercase">Etapa 1</p>
              <CardTitle>Dados do treino</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <FormField id="workout-name" label="Nome">
                <Input
                  id="workout-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={readOnly}
                  maxLength={120}
                  required
                />
              </FormField>
              <FormField id="workout-description" label="Observações gerais (opcional)">
                <textarea
                  id="workout-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  disabled={readOnly}
                  rows={2}
                  className="w-full rounded-md border border-input bg-background p-3 text-sm"
                />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <p className="text-[11px] tracking-widest text-primary uppercase">Etapa 2</p>
              <CardTitle>Exercícios</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {items.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum exercício adicionado. Comece pela{" "}
                  <a
                    href="/personal/biblioteca"
                    className="text-primary underline underline-offset-4"
                  >
                    biblioteca
                  </a>
                  .
                </p>
              ) : (
                <ol className="space-y-3">
                  {items.map((item, index) => (
                    <li key={item.key} className="rounded-md border p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium">
                          {index + 1}. {item.exerciseName} <Badge>{item.muscleGroupLabel}</Badge>
                        </p>
                        {!readOnly ? (
                          <div className="flex gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => move(index, -1)}
                              aria-label="Subir exercício"
                            >
                              ↑
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => move(index, 1)}
                              aria-label="Descer exercício"
                            >
                              ↓
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setItems((current) => current.filter((x) => x.key !== item.key))
                              }
                            >
                              Remover
                            </Button>
                          </div>
                        ) : null}
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <FormField id={`s-${item.key}`} label="Séries">
                          <Input
                            id={`s-${item.key}`}
                            type="number"
                            min={1}
                            max={20}
                            value={item.sets}
                            disabled={readOnly}
                            onChange={(e) => update(item.key, "sets", e.target.value)}
                          />
                        </FormField>
                        <FormField id={`r-${item.key}`} label="Repetições">
                          <Input
                            id={`r-${item.key}`}
                            value={item.reps}
                            maxLength={20}
                            disabled={readOnly}
                            onChange={(e) => update(item.key, "reps", e.target.value)}
                          />
                        </FormField>
                        <FormField id={`d-${item.key}`} label="Descanso (s)">
                          <Input
                            id={`d-${item.key}`}
                            type="number"
                            min={0}
                            max={600}
                            value={item.restSeconds}
                            disabled={readOnly}
                            onChange={(e) => update(item.key, "restSeconds", e.target.value)}
                          />
                        </FormField>
                        <FormField id={`c-${item.key}`} label="Carga (kg)">
                          <Input
                            id={`c-${item.key}`}
                            type="number"
                            min={0}
                            step="0.5"
                            value={item.loadKg}
                            disabled={readOnly}
                            onChange={(e) => update(item.key, "loadKg", e.target.value)}
                          />
                        </FormField>
                      </div>
                      <div className="mt-2">
                        <FormField id={`n-${item.key}`} label="Observação do personal (opcional)">
                          <Input
                            id={`n-${item.key}`}
                            value={item.notes}
                            maxLength={500}
                            disabled={readOnly}
                            onChange={(e) => update(item.key, "notes", e.target.value)}
                          />
                        </FormField>
                      </div>
                    </li>
                  ))}
                </ol>
              )}

              {!readOnly ? (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <label htmlFor="pick-exercise" className="sr-only">
                    Exercício
                  </label>
                  <select
                    id="pick-exercise"
                    className={selectClass}
                    value={pickedExercise}
                    onChange={(e) => setPickedExercise(e.target.value)}
                  >
                    <option value="">Escolha um exercício da biblioteca</option>
                    {exercises.map((exercise) => (
                      <option key={exercise.id} value={exercise.id}>
                        {exercise.name} ({exercise.muscleGroupLabel})
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addExercise}
                    disabled={!pickedExercise}
                  >
                    Adicionar exercício
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <FormAlert message={error} />
          {notice ? (
            <p role="status" className="text-sm">
              {notice}
            </p>
          ) : null}
          {readOnly ? (
            <p className="text-sm">Este treino está arquivado e não pode ser editado.</p>
          ) : null}
        </form>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <Card>
            <CardHeader>
              <p className="text-[11px] tracking-widest text-primary uppercase">Resumo</p>
              <CardTitle className="text-base">{name.trim() || "Treino sem nome"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <dl className="divide-y rounded-lg border">
                <div className="flex justify-between px-3 py-2">
                  <dt className="text-muted-foreground">Exercícios</dt>
                  <dd className="font-semibold tabular-nums">{items.length}</dd>
                </div>
                <div className="flex justify-between px-3 py-2">
                  <dt className="text-muted-foreground">Séries no total</dt>
                  <dd className="font-semibold tabular-nums">{totalSets}</dd>
                </div>
                <div className="flex justify-between px-3 py-2">
                  <dt className="text-muted-foreground">Alunos com o treino em aberto</dt>
                  <dd className="font-semibold tabular-nums">{assignedNames.length}</dd>
                </div>
              </dl>
              {assignedNames.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-[11px] tracking-widest text-muted-foreground uppercase">
                    Atribuído a
                  </p>
                  <ul className="space-y-1">
                    {assignedNames.slice(0, 6).map((n) => (
                      <li key={n} className="flex items-center gap-2">
                        <span className="size-1.5 rounded-full bg-primary" aria-hidden />
                        {n}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  Ainda não atribuído. Use o bloco abaixo para atribuir a um aluno.
                </p>
              )}
            </CardContent>
          </Card>
          {workoutId && !readOnly ? (
            <AssignSection
              workoutId={workoutId}
              students={students}
              assignments={assignments}
              onDone={() => queryClient.invalidateQueries({ queryKey: workoutKeys.assignments })}
            />
          ) : null}
          {workout && !readOnly ? <ClassAssignForm workout={workout} /> : null}
        </aside>
      </div>
    </div>
  );
}

function AssignSection({
  workoutId,
  students,
  assignments,
  onDone,
}: {
  workoutId: string;
  students: TrainerStudentView[];
  assignments: AssignmentView[];
  onDone: () => void;
}) {
  const [studentId, setStudentId] = useState("");
  const [kind, setKind] = useState<"fixed_period" | "flexible_start">("fixed_period");
  const [periodStart, setPeriodStart] = useState(todayIso());
  const [periodEnd, setPeriodEnd] = useState(addDaysIso(todayIso(), 6));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/workouts/${workoutId}/assignments`, {
        method: "POST",
        body: {
          studentId,
          scheduleKind: kind,
          periodStart,
          periodEnd: kind === "fixed_period" ? periodEnd : null,
        },
      });
      setNotice("Treino atribuído. Cada atribuição tem seu próprio histórico.");
      onDone();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Não foi possível atribuir.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Atribuir a aluno</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {students.length === 0 ? (
          <p className="text-muted-foreground">Você ainda não tem alunos com vínculo ativo.</p>
        ) : (
          <form className="space-y-3" onSubmit={assign} noValidate>
            <FormField id="assign-student" label="Aluno">
              <select
                id="assign-student"
                className={selectClass}
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                required
              >
                <option value="">Escolha um aluno</option>
                {students.map((student) => (
                  <option key={student.studentId} value={student.studentId}>
                    {student.studentName} (@{student.studentUsername})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="assign-kind" label="Programação">
              <select
                id="assign-kind"
                className={selectClass}
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
              >
                <option value="fixed_period">{scheduleLabels.fixed_period}</option>
                <option value="flexible_start">{scheduleLabels.flexible_start}</option>
              </select>
            </FormField>
            <FormField
              id="assign-start"
              label={kind === "fixed_period" ? "Data inicial" : "Início da janela"}
            >
              <Input
                id="assign-start"
                type="date"
                min={todayIso()}
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                required
              />
            </FormField>
            {kind === "fixed_period" ? (
              <FormField id="assign-end" label="Data final">
                <Input
                  id="assign-end"
                  type="date"
                  min={periodStart}
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  required
                />
              </FormField>
            ) : (
              <p className="text-muted-foreground">
                O aluno escolhe a data de início entre {formatDay(periodStart)} e{" "}
                {formatDay(addDaysIso(periodStart, 6))}.
              </p>
            )}
            <FormAlert message={error} />
            {notice ? <p role="status">{notice}</p> : null}
            <Button type="submit">Atribuir treino</Button>
          </form>
        )}

        {assignments.length > 0 ? (
          <div className="space-y-2 border-t pt-3">
            <p className="font-medium">Atribuições deste treino</p>
            <ul className="space-y-2">
              {assignments.map((assignment) => (
                <AssignmentRow key={assignment.id} assignment={assignment} onDone={onDone} />
              ))}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function AssignmentRow({ assignment, onDone }: { assignment: AssignmentView; onDone: () => void }) {
  const [periodEnd, setPeriodEnd] = useState(addDaysIso(todayIso(), 6));
  const [error, setError] = useState<string | null>(null);

  async function reopen() {
    setError(null);
    try {
      await apiRequest(`/assignments/${assignment.id}/reopen`, {
        method: "POST",
        body: assignment.scheduleKind === "fixed_period" ? { periodEnd } : {},
      });
      onDone();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Não foi possível reabrir.");
    }
  }

  return (
    <li className="space-y-1 rounded-md border p-2">
      <p>{assignment.studentName}</p>
      <p className="text-muted-foreground">
        {formatDay(assignment.periodStart)} a {formatDay(assignment.periodEnd)} ·{" "}
        {scheduleLabels[assignment.scheduleKind]}
      </p>
      <p className="text-muted-foreground">
        {assignmentStatusLabels[assignment.status]} · criada em{" "}
        {formatDateTime(assignment.createdAt)}
      </p>
      {assignment.execution?.status === "finished" ? (
        <p className="text-muted-foreground">
          Realizado em {formatDateTime(assignment.execution.finishedAt ?? assignment.createdAt)},
          com {Math.round(assignment.execution.elapsedSeconds / 60)} min de treino.
        </p>
      ) : null}
      {assignment.status === "not_done" ? (
        <div className="space-y-2">
          {assignment.scheduleKind === "fixed_period" ? (
            <Input
              aria-label="Nova data final"
              type="date"
              min={todayIso()}
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
            />
          ) : null}
          <Button type="button" variant="outline" size="sm" onClick={reopen}>
            Reabrir treino
          </Button>
          <FormAlert message={error} />
        </div>
      ) : null}
    </li>
  );
}
