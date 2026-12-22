"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Dumbbell, Play, TrendingDown, TrendingUp } from "lucide-react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { formatDay } from "@/ui/patterns/workouts/workout-query";
import { apiRequest } from "@/shared/http/api-client";
import type { StudentDashboardView } from "@/modules/dashboard/service";
import type { MeasurementView } from "@/shared/contracts/evolution";

interface SessionContext {
  fullName: string;
}

/** Saudação pelo horário de Brasília, fuso usado pelo produto. */
function greetingFor(hour: number): string {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function brasiliaHour(now: Date): number {
  const text = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hour12: false,
    timeZone: "America/Sao_Paulo",
  }).format(now);
  return Number(text) % 24;
}

function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "";
}

const statusText: Record<string, string> = {
  awaiting_start_choice: "Escolha o dia",
  pending: "Pendente",
  in_progress: "Em andamento",
};

/**
 * Início do aluno. Tudo vem da API: treino atual, último peso, metas e avisos.
 * Quando não há dado, a tela diz isso em vez de preencher com valores inventados.
 */
export function StudentHome() {
  const ready = useHydrated();
  const context = useQuery({
    queryKey: ["me", "context"],
    queryFn: () => apiRequest<SessionContext & { userId: string }>("/me/context"),
  });
  const dashboard = useQuery({
    queryKey: ["dashboard", "student"],
    queryFn: () => apiRequest<StudentDashboardView>("/dashboard/student"),
  });
  const measurements = useQuery({
    queryKey: ["me", "measurements"],
    queryFn: () => apiRequest<{ measurements: MeasurementView[] }>("/me/measurements"),
  });
  useSessionGuard(dashboard.error);
  useSessionGuard(context.error);

  if (dashboard.isPending || context.isPending || measurements.isPending) {
    return <LoadingState title="Carregando o início…" />;
  }
  if (dashboard.isError || context.isError) return <ErrorState />;

  const d = dashboard.data;
  const name = firstNameOf(context.data.fullName);
  const greeting = ready ? greetingFor(brasiliaHour(new Date())) : "Olá";
  const current =
    d.openWorkouts.find((w) => w.displayStatus === "in_progress") ??
    d.openWorkouts.find((w) => w.displayStatus === "pending") ??
    d.openWorkouts[0] ??
    null;
  const others = current
    ? d.openWorkouts.filter((w) => w.assignmentId !== current.assignmentId)
    : [];

  // Peso: medidas em ordem cronológica decrescente; só usa registros com peso.
  const weights = (measurements.data?.measurements ?? [])
    .filter((m) => m.weightKg !== null)
    .sort((a, b) => (a.recordedOn < b.recordedOn ? 1 : -1));
  const latest = weights[0];
  const oldest = weights.at(-1);
  const delta =
    latest && oldest && weights.length > 1
      ? Math.round((latest.weightKg! - oldest.weightKg!) * 10) / 10
      : null;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs tracking-widest text-muted-foreground uppercase">Início</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          {greeting}
          {name ? `, ${name}` : ""}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Seu treino de hoje, sua evolução e os avisos do seu personal.
        </p>
      </header>

      <section aria-labelledby="treino-atual" className="grid gap-4 lg:grid-cols-3">
        <Card className="border-primary/40 bg-gradient-to-br from-primary/20 to-card lg:col-span-2">
          <CardContent className="flex h-full flex-col justify-between gap-6 p-6">
            {current ? (
              <>
                <div className="space-y-2">
                  <p id="treino-atual" className="text-xs tracking-widest text-primary uppercase">
                    Treino atual
                  </p>
                  <h2 className="text-2xl font-semibold">{current.workoutName}</h2>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <Badge variant="outline">
                      {statusText[current.displayStatus] ?? current.displayStatus}
                    </Badge>
                    <span>Disponível até {formatDay(current.dueOn)}</span>
                  </div>
                </div>
                <Button asChild size="lg" className="h-12 w-full sm:w-auto">
                  <Link href={`/aluno/treinos/${current.assignmentId}`}>
                    <Play aria-hidden />
                    {current.displayStatus === "in_progress"
                      ? "Continuar treino"
                      : "Iniciar treino"}
                  </Link>
                </Button>
              </>
            ) : (
              <EmptyState
                title="Nenhum treino em aberto"
                description="Quando seu personal programar um treino, ele aparece aqui."
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Seus personais</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {d.trainerNames.length === 0 ? (
              <EmptyState
                title="Nenhum personal conectado"
                description="Use o código de conexão do seu personal."
              />
            ) : (
              <ul className="flex flex-col gap-1">
                {d.trainerNames.map((trainer) => (
                  <li key={trainer} className="flex items-center gap-2">
                    <Dumbbell aria-hidden className="size-4 text-primary" />
                    {trainer}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      {others.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Outros treinos em aberto</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {others.map((w) => (
                <li key={w.assignmentId} className="flex items-center justify-between gap-3 py-3">
                  <Link
                    href={`/aluno/treinos/${w.assignmentId}`}
                    className="font-medium hover:underline"
                  >
                    {w.workoutName}
                  </Link>
                  <Badge variant="outline">{statusText[w.displayStatus] ?? w.displayStatus}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Evolução</CardTitle>
            <CardAction>
              <Link
                href="/aluno/evolucao"
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                Ver tudo <ArrowRight aria-hidden className="size-3" />
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {latest ? (
              <>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                      Último peso
                    </p>
                    <p className="text-3xl font-semibold tabular-nums">
                      {latest.weightKg} <span className="text-base text-muted-foreground">kg</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Registro de {formatDay(latest.recordedOn)}
                    </p>
                  </div>
                  {delta !== null ? (
                    <p
                      className={`inline-flex items-center gap-1 text-sm font-medium ${delta <= 0 ? "text-emerald-400" : "text-primary"}`}
                    >
                      {delta <= 0 ? (
                        <TrendingDown aria-hidden className="size-4" />
                      ) : (
                        <TrendingUp aria-hidden className="size-4" />
                      )}
                      {delta > 0 ? "+" : ""}
                      {delta} kg desde o primeiro registro
                    </p>
                  ) : null}
                </div>
              </>
            ) : (
              <EmptyState
                title="Nenhum peso registrado"
                description="Registre seu peso em Evolução para acompanhar a tendência."
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Metas em andamento</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {d.goalsInProgress.length === 0 ? (
              <EmptyState title="Nenhuma meta em andamento" description="Crie metas em Evolução." />
            ) : (
              <ul className="flex flex-col gap-3">
                {d.goalsInProgress.map((g) => (
                  <li key={g.id} className="space-y-1">
                    <div className="flex justify-between gap-2">
                      <span>{g.name}</span>
                      <span className="text-muted-foreground tabular-nums">{g.progress}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <div
                        className="h-full bg-primary"
                        style={{ width: `${Math.min(100, g.progress)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Avisos do personal</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          {d.notices.length === 0 ? (
            <EmptyState title="Nenhum aviso" />
          ) : (
            <ul className="flex flex-col gap-3">
              {d.notices.map((n) => (
                <li key={n.id} className="rounded-lg border bg-muted/30 p-3 whitespace-pre-wrap">
                  {n.body}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
