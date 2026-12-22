"use client";

import Link from "next/link";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { apiRequest } from "@/shared/http/api-client";
import type { TrainerDashboardView, StudentDashboardView } from "@/modules/dashboard/service";

const statusLabel: Record<string, string> = {
  awaiting_start_choice: "Aguardando escolha de início",
  pending: "Pendente",
  in_progress: "Em andamento",
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-1 p-5">
        <span className="text-muted-foreground text-sm">{label}</span>
        <span className="text-2xl font-semibold">{value}</span>
      </CardContent>
    </Card>
  );
}

export function TrainerDashboard() {
  const query = useQuery({
    queryKey: ["dashboard", "trainer"],
    queryFn: () => apiRequest<TrainerDashboardView>("/dashboard/trainer"),
  });
  useSessionGuard(query.error);

  if (query.isPending) return <LoadingState title="Carregando o painel…" />;
  if (query.isError) return <ErrorState />;
  const d = query.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Stat label="Alunos com vínculo ativo" value={d.activeStudents} />
        <Stat label="Bloqueados" value={d.blockedStudents} />
        <Stat label="Treinos em aberto" value={d.openWorkouts.length} />
        <Stat
          label="Nota média"
          value={
            d.review.average === null ? "—" : `${d.review.average.toLocaleString("pt-BR")} / 5`
          }
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Treinos em aberto</CardTitle>
          </CardHeader>
          <CardContent>
            {d.openWorkouts.length === 0 ? (
              <EmptyState title="Nenhum treino em aberto" />
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {d.openWorkouts.map((w) => (
                  <li key={w.assignmentId} className="flex items-center justify-between gap-2">
                    <span>
                      {w.studentName} · {w.workoutName}
                    </span>
                    <Badge variant="outline">
                      {statusLabel[w.displayStatus] ?? w.displayStatus}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Conversas recentes</CardTitle>
          </CardHeader>
          <CardContent>
            {d.recentChats.length === 0 ? (
              <EmptyState title="Nenhuma conversa recente" />
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {d.recentChats.map((c) => (
                  <li key={c.studentId}>
                    <Link
                      className="font-medium underline underline-offset-4"
                      href="/personal/mensagens"
                    >
                      {c.studentName ?? "Aluno"}
                    </Link>
                    <p className="text-muted-foreground truncate">{c.lastMessagePreview}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function StudentDashboard() {
  const query = useQuery({
    queryKey: ["dashboard", "student"],
    queryFn: () => apiRequest<StudentDashboardView>("/dashboard/student"),
  });

  if (query.isPending) return <LoadingState title="Carregando o início…" />;
  if (query.isError) return <ErrorState />;
  const d = query.data;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Treinos em aberto</CardTitle>
        </CardHeader>
        <CardContent>
          {d.openWorkouts.length === 0 ? (
            <EmptyState
              title="Nenhum treino em aberto"
              description="Quando seu personal programar um treino, ele aparece aqui."
            />
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {d.openWorkouts.map((w) => (
                <li key={w.assignmentId} className="flex items-center justify-between gap-2">
                  <Link
                    className="font-medium underline underline-offset-4"
                    href={`/aluno/treinos/${w.assignmentId}`}
                  >
                    {w.workoutName}
                  </Link>
                  <Badge variant="outline">{statusLabel[w.displayStatus] ?? w.displayStatus}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Seus personais</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          {d.trainerNames.length === 0 ? (
            <EmptyState
              title="Nenhum personal conectado"
              description="Use o código de conexão do seu personal."
            />
          ) : (
            <ul className="flex flex-col gap-1">
              {d.trainerNames.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Avisos do personal</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          {d.notices.length === 0 ? (
            <EmptyState title="Nenhum aviso" />
          ) : (
            <ul className="flex flex-col gap-2">
              {d.notices.map((n) => (
                <li key={n.id} className="whitespace-pre-wrap">
                  {n.body}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Metas em andamento</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          {d.goalsInProgress.length === 0 ? (
            <EmptyState title="Nenhuma meta em andamento" description="Crie metas em Evolução." />
          ) : (
            <ul className="flex flex-col gap-2">
              {d.goalsInProgress.map((g) => (
                <li key={g.id} className="flex justify-between gap-2">
                  <span>{g.name}</span>
                  <span className="text-muted-foreground">{g.progress}%</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
