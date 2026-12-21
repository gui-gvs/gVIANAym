"use client";

import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { FormAlert, FormStatus } from "@/ui/patterns/form-feedback";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { SessionsView, SessionView } from "@/shared/contracts/views";
import { accountKeys } from "@/ui/patterns/account/query-keys";

/** Sessões ativas. Encerrar a atual equivale a sair. */
export function SessionsPanel() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const query = useQuery({
    queryKey: accountKeys.sessions,
    queryFn: () => apiRequest<SessionsView>("/sessions"),
  });

  async function revoke(session: SessionView) {
    setActionError(null);
    setNotice(null);
    try {
      await apiRequest(`/sessions/${session.id}`, { method: "DELETE", body: {} });
      if (session.current) {
        router.replace("/entrar");
        return;
      }
      setNotice("Sessão encerrada.");
      await queryClient.invalidateQueries({ queryKey: accountKeys.sessions });
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : "Não foi possível encerrar a sessão.",
      );
    }
  }

  async function revokeOthers() {
    setActionError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ revokedSessions: number }>("/sessions/others", {
        method: "DELETE",
        body: {},
      });
      setNotice(`${result.revokedSessions} sessão(ões) encerrada(s).`);
      await queryClient.invalidateQueries({ queryKey: accountKeys.sessions });
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : "Não foi possível encerrar as sessões.",
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sessões ativas</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <FormAlert message={actionError} />
        <FormStatus message={notice} />

        {query.isPending ? <LoadingState title="Carregando sessões..." /> : null}
        {query.isError ? (
          <ErrorState
            title="Não foi possível carregar as sessões."
            description={query.error.message}
          />
        ) : null}
        {query.data && query.data.sessions.length === 0 ? (
          <EmptyState title="Nenhuma sessão ativa." />
        ) : null}

        {query.data && query.data.sessions.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {query.data.sessions.map((session) => (
              <li
                key={session.id}
                className="flex flex-col gap-2 rounded-md border border-border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-1">
                  <span className="font-medium">
                    {session.current ? "Esta sessão" : "Outro dispositivo"}
                  </span>
                  <span className="text-muted-foreground">
                    Iniciada em {formatDateTime(session.createdAt)}
                  </span>
                </div>
                <Button variant="outline" size="sm" onClick={() => revoke(session)}>
                  {session.current ? "Sair deste dispositivo" : "Encerrar"}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}

        {query.data && query.data.sessions.length > 1 ? (
          <Button variant="secondary" onClick={revokeOthers}>
            Encerrar todas as outras sessões
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(
    new Date(iso),
  );
}
