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
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { GroupView } from "@/shared/contracts/groups";

export const groupKeys = {
  trainer: ["groups"] as const,
  detail: (id: string) => ["groups", id] as const,
  student: ["me", "groups"] as const,
};

/** Lista de grupos do personal e criação. */
export function GroupsPanel() {
  const ready = useHydrated();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: groupKeys.trainer,
    queryFn: async () => {
      try {
        return await apiRequest<{ groups: GroupView[] }>("/groups");
      } catch (cause) {
        if (cause instanceof ApiError && cause.code === "UNAUTHENTICATED")
          router.replace("/entrar");
        throw cause;
      }
    },
  });

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    const data = new FormData(event.currentTarget);
    try {
      await apiRequest<GroupView>("/groups", {
        method: "POST",
        body: {
          name: String(data.get("name") ?? ""),
          description: String(data.get("description") ?? ""),
        },
      });
      event.currentTarget.reset();
      await queryClient.invalidateQueries({ queryKey: groupKeys.trainer });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Não foi possível criar o grupo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <section aria-labelledby="grupos-titulo" className="space-y-3">
        <h2 id="grupos-titulo" className="text-lg font-semibold">
          Seus grupos
        </h2>
        {!ready || query.isPending ? (
          <LoadingState title="Carregando grupos…" />
        ) : query.isError ? (
          <ErrorState title="Não foi possível carregar os grupos." />
        ) : query.data.groups.length === 0 ? (
          <EmptyState
            title="Nenhum grupo ainda"
            description="Crie um grupo para reunir alunos e enviar comunicados."
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {query.data.groups.map((group) => (
              <li key={group.id}>
                <Card className="h-full transition-colors hover:border-primary/50">
                  <CardHeader>
                    <CardTitle className="text-base">{group.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {group.archived ? <Badge>Arquivado</Badge> : null}
                    {group.description ? (
                      <p className="text-muted-foreground">{group.description}</p>
                    ) : null}
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/personal/grupos/${group.id}`}>Abrir grupo</Link>
                    </Button>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="novo-grupo">
        <Card>
          <CardHeader>
            <CardTitle id="novo-grupo">Novo grupo</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={create} noValidate>
              <FormField id="grupo-nome" label="Nome">
                <Input id="grupo-nome" name="name" required maxLength={120} />
              </FormField>
              <FormField id="grupo-descricao" label="Descrição (opcional)">
                <Input id="grupo-descricao" name="description" maxLength={500} />
              </FormField>
              <FormAlert message={error} />
              <Button type="submit" disabled={saving}>
                Criar grupo
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
