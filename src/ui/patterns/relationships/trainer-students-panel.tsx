"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/ui/components/button";
import { Badge } from "@/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { FormAlert, FormStatus } from "@/ui/patterns/form-feedback";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { formatDateTime, relationshipKeys } from "@/ui/patterns/relationships/query-keys";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { ConnectionCodeView, TrainerStudentView } from "@/shared/contracts/relationships";

/**
 * Área do personal: alunos com vínculo ativo, código de conexão, bloqueio e
 * encerramento. Quem não é personal recebe a mensagem de acesso negado da API.
 */
export function TrainerStudentsPanel() {
  const ready = useHydrated();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [code, setCode] = useState<ConnectionCodeView | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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
      <Card>
        <CardHeader>
          <CardTitle>Código de conexão</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Gere um código e informe-o ao aluno. Ele vale por 24 horas e só pode ser usado uma vez.
          </p>
          <div>
            <Button type="button" onClick={generateCode} disabled={!ready}>
              Gerar código de conexão
            </Button>
          </div>
          {code ? (
            <div className="rounded-lg border border-primary/40 bg-muted p-4">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Seu código</p>
              <p
                data-testid="connection-code"
                className="mt-1 font-mono text-2xl font-semibold tracking-widest"
              >
                {code.code}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Válido até {formatDateTime(code.expiresAt)}.
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <FormAlert message={actionError} />
      <FormStatus message={notice} />

      <section aria-labelledby="students-heading" className="flex flex-col gap-4">
        <h2 id="students-heading" className="text-lg font-semibold">
          Meus alunos
        </h2>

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
        {query.isSuccess && query.data.students.length === 0 ? (
          <EmptyState
            title="Nenhum aluno conectado ainda."
            description="Gere um código de conexão e peça ao aluno para informá-lo na própria conta."
          />
        ) : null}
        {query.isSuccess && query.data.students.length > 0 ? (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {query.data.students.map((student) => (
              <li key={student.relationshipId}>
                <Card className="h-full">
                  <CardContent className="flex flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{student.studentName}</p>
                        <p className="truncate text-sm text-muted-foreground">
                          @{student.studentUsername}
                        </p>
                      </div>
                      {student.blocked ? (
                        <Badge variant="outline">Bloqueado</Badge>
                      ) : (
                        <Badge>Ativo</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Conectado em {formatDateTime(student.startedAt)}
                    </p>
                    <div className="mt-auto flex flex-wrap gap-2">
                      <Link
                        href={`/personal/alunos/${student.studentId}`}
                        className="inline-flex h-8 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
                      >
                        Abrir perfil
                      </Link>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!ready || busyId === student.studentId}
                        onClick={() => toggleBlock(student)}
                      >
                        {student.blocked ? "Desbloquear" : "Bloquear"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={!ready || busyId === student.studentId}
                        onClick={() => endRelationship(student)}
                      >
                        Encerrar vínculo
                      </Button>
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
