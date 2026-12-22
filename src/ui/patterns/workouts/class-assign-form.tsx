"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert } from "@/ui/patterns/form-feedback";
import {
  addDaysIso,
  formatDay,
  scheduleLabels,
  todayIso,
  workoutKeys,
} from "@/ui/patterns/workouts/workout-query";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { WorkoutView } from "@/shared/contracts/workouts";
import type { ExerciseView } from "@/shared/contracts/exercises";
import type { TrainerStudentView } from "@/shared/contracts/relationships";

interface Line {
  key: string;
  exerciseId: string;
  exerciseName: string;
  sets: string;
  reps: string;
  restSeconds: string;
  loadKg: string;
  notes: string;
}

const selectClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function templateLines(workout: WorkoutView): Line[] {
  return workout.items.map((item) => ({
    key: item.id,
    exerciseId: item.exerciseId,
    exerciseName: item.exerciseName,
    sets: String(item.sets),
    reps: item.reps ?? "",
    restSeconds: String(item.restSeconds),
    loadKg: item.loadKg === null ? "" : String(item.loadKg),
    notes: item.notes ?? "",
  }));
}

function signature(lines: Line[]): string {
  return JSON.stringify(
    lines.map((line) => [
      line.exerciseId,
      line.sets,
      line.reps,
      line.restSeconds,
      line.loadKg,
      line.notes,
    ]),
  );
}

/**
 * Aula compartilhada (REQUISITOS §12.2): vários alunos recebem o mesmo treino,
 * e cada um pode ter exercícios diferentes. Cada aluno tem registro próprio.
 */
export function ClassAssignForm({ workout }: { workout: WorkoutView }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [lines, setLines] = useState<Record<string, Line[]>>({});
  const [kind, setKind] = useState<"fixed_period" | "flexible_start">("fixed_period");
  const [periodStart, setPeriodStart] = useState(todayIso());
  const [periodEnd, setPeriodEnd] = useState(addDaysIso(todayIso(), 6));
  const [pickedExercise, setPickedExercise] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const students = useQuery({
    queryKey: ["trainer", "students"],
    queryFn: () => apiRequest<{ students: TrainerStudentView[] }>("/trainer/students"),
  });
  const exercises = useQuery({
    queryKey: ["exercises", "all"],
    queryFn: () => apiRequest<{ exercises: ExerciseView[] }>("/exercises"),
  });

  function toggle(studentId: string) {
    setSelected((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId],
    );
    setLines((current) =>
      current[studentId] ? current : { ...current, [studentId]: templateLines(workout) },
    );
  }

  function updateLine(studentId: string, key: string, field: keyof Line, value: string) {
    setLines((current) => ({
      ...current,
      [studentId]: current[studentId]!.map((line) =>
        line.key === key ? { ...line, [field]: value } : line,
      ),
    }));
  }

  function removeLine(studentId: string, key: string) {
    setLines((current) => ({
      ...current,
      [studentId]: current[studentId]!.filter((line) => line.key !== key),
    }));
  }

  function addLine(studentId: string) {
    const found = exercises.data?.exercises.find((exercise) => exercise.id === pickedExercise);
    if (!found) return;
    setLines((current) => ({
      ...current,
      [studentId]: [
        ...current[studentId]!,
        {
          key: `${found.id}-${Date.now()}`,
          exerciseId: found.id,
          exerciseName: found.name,
          sets: String(found.defaultSets ?? 3),
          reps: found.defaultReps ?? "",
          restSeconds: String(found.defaultRestSeconds ?? 60),
          loadKg: found.defaultLoadKg === null ? "" : String(found.defaultLoadKg),
          notes: "",
        },
      ],
    }));
    setPickedExercise("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    const template = templateLines(workout);
    const overrides = selected
      .filter((studentId) => signature(lines[studentId] ?? []) !== signature(template))
      .map((studentId) => ({
        studentId,
        items: (lines[studentId] ?? []).map((line) => ({
          exerciseId: line.exerciseId,
          sets: Number(line.sets),
          reps: line.reps.trim() || null,
          restSeconds: Number(line.restSeconds),
          loadKg: line.loadKg.trim() === "" ? null : Number(line.loadKg),
          notes: line.notes.trim() || null,
        })),
      }));
    try {
      const result = await apiRequest<{ assigned: { id: string }[] }>(
        `/workouts/${workout.id}/classes`,
        {
          method: "POST",
          body: {
            title,
            studentIds: selected,
            scheduleKind: kind,
            periodStart,
            periodEnd: kind === "fixed_period" ? periodEnd : null,
            overrides,
          },
        },
      );
      setNotice(
        `Aula criada para ${result.assigned.length} aluno(s). Cada um tem seu próprio registro.`,
      );
      setSelected([]);
      setLines({});
      await queryClient.invalidateQueries({ queryKey: workoutKeys.assignments });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Não foi possível criar a aula.");
    } finally {
      setBusy(false);
    }
  }

  const studentList = students.data?.students ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Aula compartilhada</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {studentList.length === 0 ? (
          <p className="text-muted-foreground">Você ainda não tem alunos com vínculo ativo.</p>
        ) : (
          <form className="space-y-3" onSubmit={submit} noValidate>
            <FormField id="class-title" label="Nome da aula">
              <Input
                id="class-title"
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </FormField>
            <fieldset className="space-y-1">
              <legend className="mb-1 font-medium">Alunos</legend>
              {studentList.map((student) => (
                <label key={student.studentId} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selected.includes(student.studentId)}
                    onChange={() => toggle(student.studentId)}
                  />
                  {student.studentName}{" "}
                  <span className="text-muted-foreground">@{student.studentUsername}</span>
                </label>
              ))}
            </fieldset>

            {selected.map((studentId) => {
              const student = studentList.find((s) => s.studentId === studentId);
              const studentLines = lines[studentId] ?? [];
              return (
                <details key={studentId} className="rounded-md border p-2" open>
                  <summary className="cursor-pointer font-medium">
                    Exercícios de {student?.studentName}
                  </summary>
                  <ul className="mt-2 space-y-2">
                    {studentLines.map((line) => (
                      <li
                        key={line.key}
                        className="grid grid-cols-2 gap-2 rounded border p-2 sm:grid-cols-5"
                      >
                        <p className="col-span-2 font-medium sm:col-span-5">{line.exerciseName}</p>
                        <Input
                          aria-label={`Séries de ${line.exerciseName}`}
                          type="number"
                          min={1}
                          max={20}
                          value={line.sets}
                          onChange={(e) => updateLine(studentId, line.key, "sets", e.target.value)}
                        />
                        <Input
                          aria-label={`Repetições de ${line.exerciseName}`}
                          value={line.reps}
                          maxLength={20}
                          onChange={(e) => updateLine(studentId, line.key, "reps", e.target.value)}
                        />
                        <Input
                          aria-label={`Descanso de ${line.exerciseName} em segundos`}
                          type="number"
                          min={0}
                          max={600}
                          value={line.restSeconds}
                          onChange={(e) =>
                            updateLine(studentId, line.key, "restSeconds", e.target.value)
                          }
                        />
                        <Input
                          aria-label={`Carga de ${line.exerciseName} em kg`}
                          type="number"
                          min={0}
                          step="0.5"
                          value={line.loadKg}
                          onChange={(e) =>
                            updateLine(studentId, line.key, "loadKg", e.target.value)
                          }
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeLine(studentId, line.key)}
                        >
                          Remover
                        </Button>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <label htmlFor={`add-${studentId}`} className="sr-only">
                      Exercício a adicionar
                    </label>
                    <select
                      id={`add-${studentId}`}
                      className={selectClass}
                      value={pickedExercise}
                      onChange={(e) => setPickedExercise(e.target.value)}
                    >
                      <option value="">Adicionar exercício só para este aluno</option>
                      {exercises.data?.exercises.map((exercise) => (
                        <option key={exercise.id} value={exercise.id}>
                          {exercise.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!pickedExercise}
                      onClick={() => addLine(studentId)}
                    >
                      Adicionar
                    </Button>
                  </div>
                </details>
              );
            })}

            <FormField id="class-kind" label="Programação">
              <select
                id="class-kind"
                className={selectClass}
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
              >
                <option value="fixed_period">{scheduleLabels.fixed_period}</option>
                <option value="flexible_start">{scheduleLabels.flexible_start}</option>
              </select>
            </FormField>
            <FormField
              id="class-start"
              label={kind === "fixed_period" ? "Data inicial" : "Início da janela"}
            >
              <Input
                id="class-start"
                type="date"
                min={todayIso()}
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                required
              />
            </FormField>
            {kind === "fixed_period" ? (
              <FormField id="class-end" label="Data final">
                <Input
                  id="class-end"
                  type="date"
                  min={periodStart}
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  required
                />
              </FormField>
            ) : (
              <p className="text-muted-foreground">
                Cada aluno escolhe o início até {formatDay(addDaysIso(periodStart, 6))}.
              </p>
            )}
            <FormAlert message={error} />
            {notice ? <p role="status">{notice}</p> : null}
            <Button
              type="submit"
              disabled={busy || selected.length === 0 || title.trim().length < 2}
            >
              Criar aula
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
