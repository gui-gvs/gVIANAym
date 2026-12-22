"use client";

import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { formatDateTime } from "@/ui/patterns/relationships/query-keys";
import { groupKeys } from "@/ui/patterns/groups/groups-panel";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { AnnouncementView, StudentGroupView } from "@/shared/contracts/groups";

/** Grupos do aluno: comunicados, preferência de notificação e saída do grupo. */
export function StudentGroupsPanel() {
  const ready = useHydrated();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: groupKeys.student,
    queryFn: async () => {
      try {
        return await apiRequest<{ groups: StudentGroupView[] }>("/me/groups");
      } catch (cause) {
        if (cause instanceof ApiError && cause.code === "UNAUTHENTICATED")
          router.replace("/entrar");
        throw cause;
      }
    },
  });

  async function act(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: groupKeys.student });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Não foi possível concluir a ação.");
    }
  }

  if (!ready || query.isPending) return <LoadingState title="Carregando grupos…" />;
  if (query.isError) return <ErrorState title="Não foi possível carregar seus grupos." />;
  if (query.data.groups.length === 0) {
    return (
      <EmptyState
        title="Você não participa de nenhum grupo"
        description="Quando seu personal incluir você em um grupo, ele aparece aqui."
      />
    );
  }

  return (
    <div className="space-y-4">
      <FormAlert message={error} />
      {query.data.groups.map((group) => (
        <Card key={group.groupId}>
          <CardHeader>
            <CardTitle className="text-base">{group.groupName}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge>Personal: {group.trainerName}</Badge>
              {group.archived ? <Badge>Arquivado</Badge> : null}
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={group.notifyAnnouncements}
                onChange={(event) =>
                  act(() =>
                    apiRequest(`/me/groups/${group.groupId}/preferences`, {
                      method: "PUT",
                      body: { notifyAnnouncements: event.target.checked },
                    }),
                  )
                }
              />
              Receber notificações dos comunicados (os comunicados continuam visíveis aqui)
            </label>
            <Announcements groupId={group.groupId} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (window.confirm(`Sair do grupo ${group.groupName}?`)) {
                  act(() =>
                    apiRequest(`/me/groups/${group.groupId}/leave`, { method: "POST", body: {} }),
                  );
                }
              }}
            >
              Sair do grupo
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function Announcements({ groupId }: { groupId: string }) {
  const query = useQuery({
    queryKey: [...groupKeys.detail(groupId), "announcements"],
    queryFn: () =>
      apiRequest<{ announcements: AnnouncementView[] }>(`/groups/${groupId}/announcements`),
  });
  if (query.isPending) return <LoadingState title="Carregando comunicados…" />;
  if (query.isError) return <ErrorState title="Não foi possível carregar os comunicados." />;
  if (query.data.announcements.length === 0)
    return <p className="text-muted-foreground">Nenhum comunicado.</p>;
  return (
    <ul className="space-y-2">
      {query.data.announcements.map((item) => (
        <li key={item.id} className="rounded-md border p-3">
          <p className="whitespace-pre-line">{item.body}</p>
          <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</p>
        </li>
      ))}
    </ul>
  );
}
