"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { formatDateTime } from "@/ui/patterns/relationships/query-keys";
import {
  formatDay,
  todayIso,
  addDaysIso,
  scheduleLabels,
} from "@/ui/patterns/workouts/workout-query";
import { groupKeys } from "@/ui/patterns/groups/groups-panel";
import { initialsOf } from "@/ui/patterns/shell/app-shell";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { AnnouncementView, GroupMemberView, GroupView } from "@/shared/contracts/groups";
import type { WorkoutView } from "@/shared/contracts/workouts";
import type { TrainerStudentView } from "@/shared/contracts/relationships";

const selectClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type BatchSummary = {
  batchId: string;
  assigned: { id: string }[];
  skipped: { studentId: string; studentName: string; reason: string }[];
};

/** Detalhe do grupo: membros, comunicados e atribuição de treino ao grupo. */
export function GroupDetail({ groupId }: { groupId: string }) {
  const ready = useHydrated();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const detail = useQuery({
    queryKey: groupKeys.detail(groupId),
    queryFn: () =>
      apiRequest<{ group: GroupView; members: GroupMemberView[] }>(`/groups/${groupId}`),
  });
  const announcements = useQuery({
    queryKey: [...groupKeys.detail(groupId), "announcements"],
    queryFn: () =>
      apiRequest<{ announcements: AnnouncementView[] }>(`/groups/${groupId}/announcements`),
  });
  const students = useQuery({
    queryKey: ["trainer", "students"],
    queryFn: () => apiRequest<{ students: TrainerStudentView[] }>("/trainer/students"),
  });
  const workouts = useQuery({
    queryKey: ["workouts", "active"],
    queryFn: () => apiRequest<{ workouts: WorkoutView[] }>("/workouts?status=active"),
  });

  async function run(action: () => Promise<unknown>, success: string) {
    setError(null);
    setNotice(null);
    try {
      const result = await action();
      setNotice(success);
      await queryClient.invalidateQueries({ queryKey: groupKeys.detail(groupId) });
      return result;
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Não foi possível concluir a ação.");
      return undefined;
    }
  }

  if (!ready || detail.isPending) return <LoadingState title="Carregando grupo…" />;
  if (detail.isError) return <ErrorState title="Grupo não encontrado." />;

  const { group, members } = detail.data;
  const memberIds = new Set(members.map((member) => member.studentId));
  const available = (students.data?.students ?? []).filter((s) => !memberIds.has(s.studentId));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Alunos do grupo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {members.length === 0 ? (
              <p className="text-muted-foreground">Nenhum aluno neste grupo ainda.</p>
            ) : (
              <ul className="divide-y">
                {members.map((member) => (
                  <li
                    key={member.studentId}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden
                        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/20 text-xs font-semibold text-primary"
                      >
                        {initialsOf(member.studentName)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{member.studentName}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          @{member.studentUsername}
                        </span>
                      </span>
                      {member.blocked ? <Badge variant="outline">Bloqueado</Badge> : null}
                    </span>
                    {!group.archived ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (window.confirm(`Remover ${member.studentName} do grupo?`)) {
                            run(
                              () =>
                                apiRequest(`/groups/${groupId}/members/${member.studentId}`, {
                                  method: "DELETE",
                                  body: {},
                                }),
                              "Aluno removido do grupo.",
                            );
                          }
                        }}
                      >
                        Remover
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}

            {!group.archived && available.length > 0 ? (
              <form
                className="flex flex-wrap items-end gap-2 border-t pt-3"
                onSubmit={(event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  run(
                    () =>
                      apiRequest(`/groups/${groupId}/members`, {
                        method: "POST",
                        body: { studentId: String(data.get("studentId")) },
                      }),
                    "Aluno adicionado ao grupo.",
                  );
                }}
              >
                <FormField id="add-member" label="Adicionar aluno">
                  <select
                    id="add-member"
                    name="studentId"
                    className={selectClass}
                    required
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Escolha um aluno
                    </option>
                    {available.map((student) => (
                      <option key={student.studentId} value={student.studentId}>
                        {student.studentName} (@{student.studentUsername})
                      </option>
                    ))}
                  </select>
                </FormField>
                <Button type="submit">Adicionar</Button>
              </form>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Comunicados</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {!group.archived ? (
              <form
                className="space-y-2"
                onSubmit={(event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  run(async () => {
                    await apiRequest(`/groups/${groupId}/announcements`, {
                      method: "POST",
                      body: { body: String(data.get("body") ?? "") },
                    });
                    event.currentTarget.reset();
                    await queryClient.invalidateQueries({
                      queryKey: [...groupKeys.detail(groupId), "announcements"],
                    });
                  }, "Comunicado publicado.");
                }}
              >
                <FormField id="announcement-body" label="Novo comunicado">
                  <textarea
                    id="announcement-body"
                    name="body"
                    rows={3}
                    maxLength={2000}
                    required
                    className="w-full rounded-md border border-input bg-background p-3 text-sm"
                  />
                </FormField>
                <Button type="submit">Publicar para o grupo</Button>
              </form>
            ) : null}
            {(announcements.data?.announcements ?? []).length === 0 ? (
              <p className="text-muted-foreground">Nenhum comunicado publicado.</p>
            ) : (
              <ul className="space-y-2">
                {announcements.data?.announcements.map((item) => (
                  <li key={item.id} className="rounded-xl border bg-muted/30 p-4">
                    <p className="text-[11px] tracking-widest text-primary uppercase">Comunicado</p>
                    <p className="mt-2 whitespace-pre-line leading-relaxed">{item.body}</p>
                    <p className="mt-3 text-xs text-muted-foreground">
                      {formatDateTime(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <aside className="space-y-4">
        {!group.archived ? (
          <GroupAssignForm
            groupId={groupId}
            workouts={workouts.data?.workouts ?? []}
            memberCount={members.length}
            onResult={(result) => {
              const skipped = result.skipped.length
                ? ` ${result.skipped.length} aluno(s) não receberam: ${result.skipped.map((s) => `${s.studentName} (${s.reason})`).join("; ")}.`
                : "";
              setNotice(`Treino atribuído a ${result.assigned.length} aluno(s).${skipped}`);
              queryClient.invalidateQueries({ queryKey: groupKeys.detail(groupId) });
            }}
            onError={setError}
          />
        ) : null}
        <FormAlert message={error} />
        {notice ? (
          <p role="status" className="text-sm">
            {notice}
          </p>
        ) : null}
      </aside>
    </div>
  );
}

function GroupAssignForm({
  groupId,
  workouts,
  memberCount,
  onResult,
  onError,
}: {
  groupId: string;
  workouts: WorkoutView[];
  memberCount: number;
  onResult: (result: BatchSummary) => void;
  onError: (message: string) => void;
}) {
  const [workoutId, setWorkoutId] = useState("");
  const [kind, setKind] = useState<"fixed_period" | "flexible_start">("fixed_period");
  const [periodStart, setPeriodStart] = useState(todayIso());
  const [periodEnd, setPeriodEnd] = useState(addDaysIso(todayIso(), 6));
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    onError("");
    try {
      const result = await apiRequest<BatchSummary>(`/groups/${groupId}/assignments`, {
        method: "POST",
        body: {
          workoutId,
          scheduleKind: kind,
          periodStart,
          periodEnd: kind === "fixed_period" ? periodEnd : null,
        },
      });
      onResult(result);
    } catch (cause) {
      onError(cause instanceof ApiError ? cause.message : "Não foi possível atribuir ao grupo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Atribuir treino ao grupo</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {memberCount === 0 ? (
          <p className="text-muted-foreground">Adicione alunos antes de atribuir.</p>
        ) : (
          <form className="space-y-3" onSubmit={submit} noValidate>
            <FormField id="group-workout" label="Treino">
              <select
                id="group-workout"
                className={selectClass}
                value={workoutId}
                onChange={(e) => setWorkoutId(e.target.value)}
                required
              >
                <option value="">Escolha um treino</option>
                {workouts.map((workout) => (
                  <option key={workout.id} value={workout.id}>
                    {workout.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="group-kind" label="Programação">
              <select
                id="group-kind"
                className={selectClass}
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
              >
                <option value="fixed_period">{scheduleLabels.fixed_period}</option>
                <option value="flexible_start">{scheduleLabels.flexible_start}</option>
              </select>
            </FormField>
            <FormField id="group-start" label="Data inicial">
              <Input
                id="group-start"
                type="date"
                min={todayIso()}
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                required
              />
            </FormField>
            {kind === "fixed_period" ? (
              <FormField id="group-end" label="Data final">
                <Input
                  id="group-end"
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
            <Button type="submit" disabled={busy || !workoutId}>
              Atribuir ao grupo
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
