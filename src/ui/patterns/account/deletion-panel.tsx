"use client";

import { useHydrated } from "@/ui/patterns/use-hydrated";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert, FormStatus, applyApiError } from "@/ui/patterns/form-feedback";
import { accountDeletionRequestSchema } from "@/shared/contracts/account";
import { apiRequest } from "@/shared/http/api-client";
import type { AccountView } from "@/shared/contracts/views";
import { formatDate } from "@/ui/patterns/account/profile-form";

type DeletionValues = z.input<typeof accountDeletionRequestSchema>;

/**
 * Exclusão em duas fases (AGENTS §6): o pedido desativa a conta e abre um prazo
 * de recuperação. Nesta versão nenhum dado é apagado fisicamente; a execução
 * da exclusão definitiva depende da política de retenção ainda pendente.
 */
export function DeletionPanel({
  account,
  onChanged,
}: {
  account: AccountView;
  onChanged: () => void;
}) {
  const ready = useHydrated();
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DeletionValues>({
    resolver: zodResolver(accountDeletionRequestSchema),
    defaultValues: { password: "" },
  });

  async function request(values: DeletionValues) {
    setFormError(null);
    setNotice(null);
    try {
      await apiRequest("/users/me/deletion", { method: "POST", body: values });
      reset();
      onChanged();
    } catch (error) {
      setFormError(applyApiError(error, setError));
    }
  }

  async function cancel() {
    setFormError(null);
    setNotice(null);
    try {
      await apiRequest("/users/me/deletion", { method: "DELETE", body: {} });
      setNotice("Exclusão cancelada. Sua conta está ativa.");
      onChanged();
    } catch (error) {
      setFormError(applyApiError(error, setError));
    }
  }

  const pending = account.status === "pending_deletion";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Exclusão da conta</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <FormAlert message={formError} />
        <FormStatus message={notice} />

        {pending ? (
          <>
            <p className="text-sm">
              Sua conta está desativada para exclusão. Você pode recuperá-la até{" "}
              <strong>
                {account.deletionDeadline
                  ? formatDate(account.deletionDeadline.slice(0, 10))
                  : "o prazo informado"}
              </strong>
              .
            </p>
            <Button variant="outline" onClick={cancel}>
              Cancelar exclusão
            </Button>
          </>
        ) : (
          <form
            method="post"
            noValidate
            onSubmit={handleSubmit(request)}
            className="flex flex-col gap-5"
            aria-label="Pedir exclusão da conta"
          >
            <p className="text-sm text-muted-foreground">
              Ao pedir a exclusão, sua conta fica desativada por 7 dias, com possibilidade de
              recuperação. Nenhum dado é apagado nesta versão do aplicativo.
            </p>
            <FormField id="deletionPassword" label="Senha atual" error={errors.password?.message}>
              <Input type="password" autoComplete="current-password" {...register("password")} />
            </FormField>
            <Button type="submit" variant="destructive" disabled={isSubmitting || !ready}>
              Pedir exclusão da conta
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
