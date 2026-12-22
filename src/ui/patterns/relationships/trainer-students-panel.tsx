"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Ban, Search, UserPlus } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Card, CardContent } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { FormAlert, FormStatus } from "@/ui/patterns/form-feedback";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { initialsOf } from "@/ui/patterns/shell/app-shell";
import { formatDateTime, relationshipKeys } from "@/ui/patterns/relationships/query-keys";
import { cn } from "@/shared/lib/utils";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { ConnectionCodeView, TrainerStudentView } from "@/shared/contracts/relationships";

type Filter = "all" | "active" | "blocked";

const filterLabels: Record<Filter, string> = {
  all: "Todos",
  active: "Ativos",
  blocked: "Bloqueados",
};

/**
 * Área do personal: alunos com vínculo ativo, código de conexão, bloqueio e
 * encerramento. Busca e filtros são feitos sobre a lista real recebida da API.
 */
export function TrainerStudentsPanel() {
  const ready = useHydrated();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [code, setCode] = useState<ConnectionCodeView | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const query = useQuery({
    queryKey: relationshipKeys.trainerStudents,
    queryFn: async () => {
      try {
        return await apiRequest<{ students: TrainerStudentView[] }>("/trainer/students");
      } catch (error) {
        if (error instanceof ApiError && error.code === "UNAUTHENTICATED") {
          router.replace("/entrar");
        }
        throw error;
      }
    },
  });

  const students = useMemo(() => query.data?.students ?? [], [query.data]);
  const counts = useMemo(
    () => ({
      all: students.length,
      active: students.filter((s) => !s.blocked).length,
      blocked: students.filter((s) => s.blocked).length,
    }),
    [students],
  );
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return students.filter((s) => {
      if (filter === "active" && s.blocked) return false;
      if (filter === "blocked" && !s.blocked) return false;
      if (!term) return true;
      return (
        s.studentName.toLowerCase().includes(term) || s.studentUsername.toLowerCase().includes(term)
      );
    });
  }, [students, search, filter]);

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: relationshipKeys.trainerStudents });
  }

  async function generateCode() {
    setNotice(null);
    setActionError(null);
    try {
      setCode(
        await apiRequest<ConnectionCodeView>("/trainer/connection-codes", {
          method: "POST",
          body: {},
        }),
      );
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : "Não foi possível gerar o código.",
      );
    }
  }

  async function toggleBlock(student: TrainerStudentView) {
    setNotice(null);
    setActionError(null);
    setBusyId(student.studentId);
    try {
      if (student.blocked) {
        await apiRequest(`/trainer/blocks/${student.studentId}`, { method: "DELETE", body: {} });
        setNotice(`${student.studentName} foi desbloqueado.`);
      } else {
        await apiRequest("/trainer/blocks", {
          method: "POST",
          body: { studentId: student.studentId },
        });
        setNotice(
          `${student.studentName} foi bloqueado. Ele não poderá se conectar nem enviar mensagens.`,
        );
      }
      await refresh();
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : "Não foi possível alterar o bloqueio.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function endRelationship(student: TrainerStudentView) {
    if (
      !window.confirm(
        `Encerrar o vínculo com ${student.studentName}? Você perderá o acesso aos dados dele.`,
      )
    ) {
      return;
    }
    setNotice(null);
    setActionError(null);
    setBusyId(student.studentId);
    try {
      await apiRequest(`/relationships/${student.relationshipId}`, { method: "DELETE", body: {} });
      setNotice(`Vínculo com ${student.studentName} encerrado.`);
      await refresh();
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.message : "Não foi possível encerrar o vínculo.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {counts.all === 0
            ? "Nenhum aluno com vínculo ainda."
            : `${counts.all} ${counts.all === 1 ? "aluno" : "alunos"} na sua base · ${counts.active} ${counts.active === 1 ? "ativo" : "ativos"}`}
        </p>
        <Button type="button" onClick={generateCode} disabled={!ready}>
          <UserPlus aria-hidden /> Gerar código de conexão
        </Button>
      </div>

      {code ? (
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-4">
          <p className="text-xs tracking-widest text-muted-foreground uppercase">
            Código para o aluno
          </p>
          <p
            data-testid="connection-code"
            className="mt-1 font-mono text-2xl font-semibold tracking-widest"
          >
            {code.code}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Válido até {formatDateTime(code.expiresAt)}. Só pode ser usado uma vez.
          </p>
        </div>
      ) : null}

      <FormAlert message={actionError} />
      <FormStatus message={notice} />

      <section aria-labelledby="students-heading" className="flex flex-col gap-4">
        <h2 id="students-heading" className="sr-only">
          Meus alunos
        </h2>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative max-w-md flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="Buscar aluno por nome ou usuário"
              placeholder="Buscar por nome ou usuário"
              className="pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div
            role="tablist"
            aria-label="Filtrar alunos"
            className="flex flex-wrap gap-1 rounded-lg border p-1"
          >
            {(Object.keys(filterLabels) as Filter[]).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                onClick={() => setFilter(key)}
                className={cn(
                  "h-8 rounded-md px-3 text-sm font-medium transition-colors",
                  filter === key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                {filterLabels[key]} <span className="tabular-nums opacity-80">{counts[key]}</span>
              </button>
            ))}
          </div>
        </div>

        {query.isPending ? <LoadingState title="Carregando alunos…" /> : null}
        {query.isError ? (
          <ErrorState
            title="Não foi possível carregar os alunos."
            description={query.error instanceof ApiError ? query.error.message : undefined}
            action={
              <Button variant="outline" onClick={() => query.refetch()}>
                Tentar novamente
              </Button>
            }
          />
        ) : null}
        {query.isSuccess && students.length === 0 ? (
          <EmptyState
            title="Nenhum aluno conectado ainda."
            description="Gere um código de conexão e peça ao aluno para informá-lo na própria conta."
          />
        ) : null}
        {query.isSuccess && students.length > 0 && visible.length === 0 ? (
          <EmptyState title="Nenhum aluno encontrado" description="Ajuste a busca ou o filtro." />
        ) : null}
        {visible.length > 0 ? (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((student) => (
              <li key={student.relationshipId}>
                <Card className="h-full transition-colors hover:border-primary/50">
                  <CardContent className="flex h-full flex-col gap-4 p-5">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden
                        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-primary"
                      >
                        {initialsOf(student.studentName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{student.studentName}</p>
                        <p className="truncate text-sm text-muted-foreground">
                          @{student.studentUsername}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                          student.blocked
                            ? "border-white/20 text-muted-foreground"
                            : "border-primary/50 text-primary",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "size-1.5 rounded-full",
                            student.blocked ? "bg-muted-foreground" : "bg-primary",
                          )}
                        />
                        {student.blocked ? "Bloqueado" : "Ativo"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Conectado em {formatDateTime(student.startedAt)}
                    </p>
                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-4">
                      <Link
                        href={`/personal/alunos/${student.studentId}`}
                        className="inline-flex h-8 items-center rounded-md px-1 text-sm font-medium text-primary hover:underline"
                      >
                        Ver perfil →
                      </Link>
                      <div className="ml-auto flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!ready || busyId === student.studentId}
                          onClick={() => toggleBlock(student)}
                        >
                          {student.blocked ? (
                            "Desbloquear"
                          ) : (
                            <>
                              <Ban aria-hidden /> Bloquear
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={!ready || busyId === student.studentId}
                          onClick={() => endRelationship(student)}
                        >
                          Encerrar
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
