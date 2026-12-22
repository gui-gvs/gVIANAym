"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Dumbbell, Eye, House, LineChart, User } from "lucide-react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent } from "@/ui/components/card";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { initialsOf } from "@/ui/patterns/shell/app-shell";
import { assignmentStatusText } from "@/ui/patterns/trainer/student-profile-sections";
import { formatDay } from "@/ui/patterns/workouts/workout-query";
import { cn } from "@/shared/lib/utils";
import { apiRequest } from "@/shared/http/api-client";
import type { AssignmentView } from "@/shared/contracts/workouts";
import type { MeasurementView } from "@/shared/contracts/evolution";
import type { GoalView } from "@/shared/contracts/goals";
import type { TrainerStudentView } from "@/shared/contracts/relationships";

type Tab = "inicio" | "treino" | "evolucao" | "perfil";

const tabs: Array<{ id: Tab; label: string; icon: typeof House }> = [
  { id: "inicio", label: "Início", icon: House },
  { id: "treino", label: "Treino", icon: Dumbbell },
  { id: "evolucao", label: "Evolução", icon: LineChart },
  { id: "perfil", label: "Perfil", icon: User },
];

/**
 * Prévia da experiência do aluno para o personal. Somente leitura: os dados
 * vêm das rotas do personal, nada é executado, alterado ou enviado em nome do
 * aluno, e a sessão e o papel do personal não mudam.
 */
export function StudentPreview({ studentId }: { studentId: string }) {
  const [tab, setTab] = useState<Tab>("inicio");

  const student = useQuery({
    queryKey: ["trainer", "students"],
    queryFn: () => apiRequest<{ students: TrainerStudentView[] }>("/trainer/students"),
  });
  const assignments = useQuery({
    queryKey: ["assignments", "student", studentId],
    queryFn: () =>
      apiRequest<{ assignments: AssignmentView[] }>(`/assignments?studentId=${studentId}`),
  });
  const measurements = useQuery({
    queryKey: ["trainer", "students", studentId, "measurements"],
    queryFn: () =>
      apiRequest<{ measurements: MeasurementView[] }>(
        `/trainer/students/${studentId}/measurements`,
      ),
  });
  const goals = useQuery({
    queryKey: ["trainer", "students", studentId, "goals"],
    queryFn: () => apiRequest<{ goals: GoalView[] }>(`/trainer/students/${studentId}/goals`),
  });
  useSessionGuard(student.error);
  useSessionGuard(assignments.error);

  if (student.isPending || assignments.isPending)
    return <LoadingState title="Montando a prévia…" />;
  if (student.isError || assignments.isError)
    return <ErrorState title="Não foi possível abrir a prévia." />;

  const entry = student.data.students.find((s) => s.studentId === studentId);
  if (!entry) {
    return (
      <EmptyState
        title="Aluno sem vínculo ativo"
        description="A prévia só está disponível para alunos com vínculo ativo."
        action={
          <Button asChild variant="outline">
            <Link href="/personal/alunos">Voltar aos alunos</Link>
          </Button>
        }
      />
    );
  }

  const name = entry.studentName;
  const firstName = name.trim().split(/\s+/)[0] ?? name;
  const list = assignments.data.assignments;
  const open = list.filter(
    (a) => a.displayStatus === "pending" || a.displayStatus === "in_progress",
  );
  const weights = (measurements.data?.measurements ?? []).filter((m) => m.weightKg !== null);
  const latest = weights[0];

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        role="status"
        className="flex w-full max-w-[390px] flex-col gap-2 rounded-xl border-2 border-dashed border-primary bg-primary/10 p-4 text-sm"
      >
        <p className="flex items-center gap-2 font-semibold text-primary uppercase tracking-wide">
          <Eye aria-hidden className="size-4" /> Modo de visualização
        </p>
        <p className="text-muted-foreground">
          Você está vendo a área de {firstName} como o aluno vê. Somente leitura: não é possível
          iniciar treinos, alterar cargas ou agir em nome do aluno.
        </p>
        <Button asChild variant="outline" size="sm" className="self-start">
          <Link href="/personal">
            <ArrowLeft aria-hidden /> Sair do modo aluno
          </Link>
        </Button>
      </div>

      <div className="relative w-full max-w-[390px] overflow-hidden rounded-[2.25rem] border-[10px] border-[#1c1c1c] bg-background shadow-2xl shadow-black/60">
        <div className="flex h-[780px] flex-col">
          <header className="flex items-center justify-between border-b px-5 py-3">
            <span className="text-sm font-semibold">
              gVIANA<span className="text-primary">ym</span>
            </span>
            <span
              aria-label={name}
              className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold"
            >
              {initialsOf(name)}
            </span>
          </header>

          <main className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
            {tab === "inicio" ? (
              <>
                <div>
                  <p className="text-[11px] tracking-widest text-muted-foreground uppercase">
                    Início
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold">Olá, {firstName}</h2>
                </div>
                {open.length > 0 ? (
                  <Card className="border-primary/40 bg-gradient-to-br from-primary/20 to-card">
                    <CardContent className="space-y-3 p-5">
                      <p className="text-[11px] tracking-widest text-primary uppercase">
                        Treino atual
                      </p>
                      <p className="text-lg font-semibold">{open[0]!.workoutName}</p>
                      <p className="text-xs text-muted-foreground">
                        Disponível até {formatDay(open[0]!.dueOn)}
                      </p>
                      <span className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground opacity-80">
                        Iniciar treino (desativado na prévia)
                      </span>
                    </CardContent>
                  </Card>
                ) : (
                  <p className="rounded-xl border p-4 text-muted-foreground">
                    Nenhum treino em aberto.
                  </p>
                )}
                {latest ? (
                  <Card>
                    <CardContent className="p-4">
                      <p className="text-[11px] tracking-widest text-muted-foreground uppercase">
                        Último peso
                      </p>
                      <p className="text-2xl font-semibold tabular-nums">
                        {latest.weightKg} <span className="text-sm text-muted-foreground">kg</span>
                      </p>
                    </CardContent>
                  </Card>
                ) : null}
              </>
            ) : null}

            {tab === "treino" ? (
              <>
                <p className="text-[11px] tracking-widest text-muted-foreground uppercase">
                  Meus treinos
                </p>
                {list.length === 0 ? (
                  <p className="text-muted-foreground">Nenhum treino atribuído.</p>
                ) : (
                  list.map((a) => (
                    <Card key={a.id}>
                      <CardContent className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold">{a.workoutName}</p>
                          <Badge variant="outline">
                            {assignmentStatusText[a.displayStatus] ?? a.displayStatus}
                          </Badge>
                        </div>
                        <ol className="space-y-2">
                          {a.items.map((item, index) => (
                            <li key={item.id} className="flex justify-between gap-2 border-t pt-2">
                              <span>
                                {index + 1}. {item.exerciseName}
                              </span>
                              <span className="shrink-0 text-xs text-muted-foreground">
                                {item.sets}×{item.reps ?? "—"}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </CardContent>
                    </Card>
                  ))
                )}
              </>
            ) : null}

            {tab === "evolucao" ? (
              <>
                <p className="text-[11px] tracking-widest text-muted-foreground uppercase">
                  Evolução
                </p>
                {weights.length === 0 ? (
                  <p className="text-muted-foreground">Nenhum peso registrado.</p>
                ) : (
                  <ul className="divide-y rounded-xl border">
                    {weights.slice(0, 6).map((m) => (
                      <li key={m.id} className="flex justify-between px-4 py-3">
                        <span className="text-muted-foreground">{formatDay(m.recordedOn)}</span>
                        <span className="tabular-nums">{m.weightKg} kg</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="pt-2 text-[11px] tracking-widest text-muted-foreground uppercase">
                  Metas
                </p>
                {goals.isPending ? (
                  <p className="text-muted-foreground">Carregando…</p>
                ) : (goals.data?.goals ?? []).length === 0 ? (
                  <p className="text-muted-foreground">Nenhuma meta.</p>
                ) : (
                  <ul className="space-y-3">
                    {(goals.data?.goals ?? []).map((g) => (
                      <li key={g.id} className="space-y-1">
                        <div className="flex justify-between gap-2">
                          <span>{g.name}</span>
                          <span className="tabular-nums text-muted-foreground">{g.progress}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full bg-primary"
                            style={{ width: `${Math.min(100, g.progress)}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : null}

            {tab === "perfil" ? (
              <>
                <p className="text-[11px] tracking-widest text-muted-foreground uppercase">
                  Perfil
                </p>
                <div className="rounded-xl border p-4">
                  <p className="font-semibold">{name}</p>
                  <p className="text-muted-foreground">@{entry.studentUsername}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Personal com vínculo ativo desde {formatDay(entry.startedAt)}.
                  </p>
                </div>
              </>
            ) : null}
          </main>

          <nav
            aria-label="Navegação da prévia"
            className="grid grid-cols-4 border-t bg-[#101010] px-2 pt-2 pb-3"
          >
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-md py-1 text-[11px] transition-colors",
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}

/** Escolha do aluno para abrir a prévia. Lista somente alunos com vínculo ativo e não bloqueados. */
export function StudentPreviewPicker() {
  const students = useQuery({
    queryKey: ["trainer", "students"],
    queryFn: () => apiRequest<{ students: TrainerStudentView[] }>("/trainer/students"),
  });
  useSessionGuard(students.error);

  if (students.isPending) return <LoadingState title="Carregando alunos…" />;
  if (students.isError) return <ErrorState title="Não foi possível carregar os alunos." />;
  const active = students.data.students.filter((s) => !s.blocked);
  if (active.length === 0) {
    return (
      <EmptyState
        title="Nenhum aluno ativo"
        description="O modo aluno aparece quando há um aluno com vínculo ativo."
      />
    );
  }
  return (
    <div className="space-y-4">
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4 text-sm"
      >
        <Eye aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="text-muted-foreground">
          A prévia mostra a área do aluno na versão mobile, em modo somente leitura. Nada é
          executado ou alterado em nome dele, e sua conta continua como personal.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {active.map((s) => (
          <li key={s.studentId}>
            <Link
              href={`/personal/modo-aluno/${s.studentId}`}
              className="flex items-center gap-3 rounded-xl border p-4 transition-colors hover:border-primary/60 hover:bg-muted/40"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-primary">
                {initialsOf(s.studentName)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{s.studentName}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  @{s.studentUsername}
                </span>
              </span>
              <span className="text-xs font-medium text-primary">Abrir prévia →</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
