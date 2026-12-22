"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, CalendarCheck, Dumbbell, MessageSquare, Plus, Star, Users } from "lucide-react";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { initialsOf } from "@/ui/patterns/shell/app-shell";
import { apiRequest } from "@/shared/http/api-client";
import type { TrainerDashboardView } from "@/modules/dashboard/service";

const statusLabel: Record<string, string> = {
  awaiting_start_choice: "Aguardando escolha",
  pending: "Pendente",
  in_progress: "Em andamento",
};

interface SessionContext {
  fullName: string;
}

function Stat({
  label,
  value,
  caption,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  caption: string;
  icon: typeof Users;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
            {label}
          </span>
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Icon aria-hidden className="size-4" />
          </span>
        </div>
        <span className="text-3xl font-semibold tabular-nums">{value}</span>
        <span className="text-xs text-muted-foreground">{caption}</span>
      </CardContent>
    </Card>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/20 text-xs font-semibold text-primary"
    >
      {initialsOf(name)}
    </span>
  );
}

/** Painel do personal: indicadores reais, treinos em aberto, alunos e conversas recentes. */
export function TrainerDashboard() {
  const query = useQuery({
    queryKey: ["dashboard", "trainer"],
    queryFn: () => apiRequest<TrainerDashboardView>("/dashboard/trainer"),
  });
  const context = useQuery({
    queryKey: ["me", "context"],
    queryFn: () => apiRequest<SessionContext>("/me/context"),
  });
  useSessionGuard(query.error);
  useSessionGuard(context.error);

  if (query.isPending) return <LoadingState title="Carregando o painel…" />;
  if (query.isError) return <ErrorState />;
  const d = query.data;
  const firstName = context.data?.fullName.trim().split(/\s+/)[0] ?? "";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-widest text-primary uppercase">Painel do personal</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Bom treino{firstName ? `, ${firstName}` : ""}.
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/personal/alunos">
              <Users aria-hidden /> Alunos
            </Link>
          </Button>
          <Button asChild>
            <Link href="/personal/treinos/novo">
              <Plus aria-hidden /> Novo treino
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Alunos ativos"
          value={d.activeStudents}
          caption="com vínculo ativo"
          icon={Users}
        />
        <Stat
          label="Treinos em aberto"
          value={d.openWorkouts.length}
          caption="pendentes ou em andamento"
          icon={Dumbbell}
        />
        <Stat
          label="Bloqueados"
          value={d.blockedStudents}
          caption="vínculos bloqueados"
          icon={Activity}
        />
        <Stat
          label="Nota média"
          value={
            d.review.average === null ? "—" : `${d.review.average.toLocaleString("pt-BR")} / 5`
          }
          caption={
            d.review.count === 0
              ? "ainda sem avaliações"
              : `${d.review.count} ${d.review.count === 1 ? "avaliação" : "avaliações"}`
          }
          icon={Star}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Treinos em aberto</CardTitle>
            <CardAction>
              <Link href="/personal/treinos" className="text-xs text-primary hover:underline">
                Ver todos
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent>
            {d.openWorkouts.length === 0 ? (
              <EmptyState
                title="Nenhum treino em aberto"
                description="Atribua um treino a um aluno para acompanhar aqui."
              />
            ) : (
              <ul className="divide-y">
                {d.openWorkouts.map((w) => (
                  <li key={w.assignmentId} className="flex items-center gap-3 py-3">
                    <Avatar name={w.studentName} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{w.studentName}</p>
                      <p className="truncate text-xs text-muted-foreground">{w.workoutName}</p>
                    </div>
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
            <CardTitle className="text-base">Conversas recentes</CardTitle>
            <CardAction>
              <MessageSquare aria-hidden className="size-4 text-muted-foreground" />
            </CardAction>
          </CardHeader>
          <CardContent>
            {d.recentChats.length === 0 ? (
              <EmptyState title="Nenhuma conversa recente" />
            ) : (
              <ul className="divide-y">
                {d.recentChats.map((c) => (
                  <li key={c.studentId}>
                    <Link
                      href="/personal/mensagens"
                      className="flex items-start gap-3 py-3 hover:bg-muted/40"
                    >
                      <Avatar name={c.studentName ?? "Aluno"} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{c.studentName ?? "Aluno"}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {c.lastMessagePreview}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ações rápidas</CardTitle>
          <CardAction>
            <CalendarCheck aria-hidden className="size-4 text-muted-foreground" />
          </CardAction>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/personal/alunos", label: "Gerenciar alunos" },
            { href: "/personal/treinos/novo", label: "Criar treino" },
            { href: "/personal/biblioteca", label: "Biblioteca de exercícios" },
            { href: "/personal/grupos", label: "Aulas e grupos" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg border p-4 text-sm font-medium transition-colors hover:border-primary/60 hover:bg-muted/40"
            >
              {item.label}
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
