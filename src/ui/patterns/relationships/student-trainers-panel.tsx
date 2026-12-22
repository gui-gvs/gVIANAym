"use client";

import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert, FormStatus, applyApiError } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { useHydrated } from "@/ui/patterns/use-hydrated";
import { formatDateTime, relationshipKeys } from "@/ui/patterns/relationships/query-keys";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import {
  connectionCodeInputSchema,
  type ConnectionPreviewView,
  type StudentTrainerView,
} from "@/shared/contracts/relationships";

type CodeValues = z.input<typeof connectionCodeInputSchema>;

/**
 * Área do aluno: personais ativos e conexão por código. O aluno vê o nome do
 * personal e confirma antes do vínculo ser criado (REQUISITOS §6.1).
 */
export function StudentTrainersPanel() {
  const ready = useHydrated();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [preview, setPreview] = useState<ConnectionPreviewView | null>(null);
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const form = useForm<CodeValues>({
    resolver: zodResolver(connectionCodeInputSchema),
    defaultValues: { code: "" },
  });

  const query = useQuery({
    queryKey: relationshipKeys.studentTrainers,
    queryFn: async () => {
      try {
        return await apiRequest<{ trainers: StudentTrainerView[] }>("/me/trainers");
      } catch (error) {
        if (error instanceof ApiError && error.code === "UNAUTHENTICATED") {
          router.replace("/entrar");
        }
        throw error;
      }
    },
  });

  async function lookUp(values: CodeValues) {
    setFormError(null);
    setNotice(null);
    setPreview(null);
    try {
      const result = await apiRequest<ConnectionPreviewView>("/connections/preview", {
        method: "POST",
        body: values,
      });
      setPreview(result);
      setPendingCode(values.code);
    } catch (error) {
      setFormError(applyApiError(error, form.setError));
    }
  }

  async function confirm() {
    if (!pendingCode) return;
    setFormError(null);
    try {
      await apiRequest("/connections", { method: "POST", body: { code: pendingCode } });
      setNotice("Conexão confirmada. O personal já pode acompanhar você.");
      setPreview(null);
      setPendingCode(null);
      form.reset({ code: "" });
      await queryClient.invalidateQueries({ queryKey: relationshipKeys.studentTrainers });
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : "Não foi possível confirmar a conexão.",
      );
      setPreview(null);
      setPendingCode(null);
    }
  }

  async function endRelationship(trainer: StudentTrainerView) {
    if (
      !window.confirm(
        `Encerrar o vínculo com ${trainer.trainerName}? Seus registros de evolução continuam salvos.`,
      )
    ) {
      return;
    }
    setNotice(null);
    setFormError(null);
    try {
      await apiRequest(`/relationships/${trainer.relationshipId}`, { method: "DELETE", body: {} });
      setNotice(`Vínculo com ${trainer.trainerName} encerrado.`);
      await queryClient.invalidateQueries({ queryKey: relationshipKeys.studentTrainers });
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : "Não foi possível encerrar o vínculo.",
      );
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Conectar a um personal</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form
            method="post"
            aria-label="Informar código de conexão"
            className="flex flex-col gap-4"
            onSubmit={form.handleSubmit(lookUp)}
          >
            <FormField
              id="code"
              label="Código de conexão"
              hint="Peça o código ao seu personal. Ele tem 10 caracteres."
              error={form.formState.errors.code?.message}
            >
              <Input
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="XXXXX-XXXXX"
              />
            </FormField>
            <div>
              <Button type="submit" disabled={!ready || form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Verificando…" : "Verificar código"}
              </Button>
            </div>
          </form>

          {preview ? (
            <div
              className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-muted p-4"
              role="region"
              aria-label="Confirmar conexão"
            >
              <p className="text-sm text-muted-foreground">Você está prestes a se conectar com:</p>
              <p className="text-lg font-semibold">{preview.trainer.fullName}</p>
              <p className="text-sm text-muted-foreground">@{preview.trainer.username}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={!ready} onClick={confirm}>
                  Confirmar conexão
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPreview(null);
                    setPendingCode(null);
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          ) : null}

          <FormAlert message={formError} />
          <FormStatus message={notice} />
        </CardContent>
      </Card>

      <section aria-labelledby="trainers-heading" className="flex flex-col gap-4">
        <h2 id="trainers-heading" className="text-lg font-semibold">
          Meus personais
        </h2>

        {query.isPending ? <LoadingState title="Carregando personais…" /> : null}
        {query.isError ? (
          <ErrorState
            title="Não foi possível carregar seus personais."
            action={
              <Button variant="outline" onClick={() => query.refetch()}>
                Tentar novamente
              </Button>
            }
          />
        ) : null}
        {query.isSuccess && query.data.trainers.length === 0 ? (
          <EmptyState
            title="Você ainda não tem um personal conectado."
            description="Peça um código de conexão ao seu personal e informe-o acima."
          />
        ) : null}
        {query.isSuccess && query.data.trainers.length > 0 ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {query.data.trainers.map((trainer) => (
              <li key={trainer.relationshipId}>
                <Card>
                  <CardContent className="flex flex-col gap-3 p-5">
                    <div>
                      <p className="font-semibold">{trainer.trainerName}</p>
                      <p className="text-sm text-muted-foreground">@{trainer.trainerUsername}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Conectado em {formatDateTime(trainer.startedAt)}
                      </p>
                    </div>
                    <div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={!ready}
                        onClick={() => endRelationship(trainer)}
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
