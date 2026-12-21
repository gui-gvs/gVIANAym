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
import { confirmEmailChangeSchema, requestEmailChangeSchema } from "@/shared/contracts/account";
import { apiRequest } from "@/shared/http/api-client";
import type { AccountView } from "@/shared/contracts/views";

type RequestValues = z.input<typeof requestEmailChangeSchema>;
type ConfirmValues = z.input<typeof confirmEmailChangeSchema>;

/**
 * Troca de e-mail em duas etapas: a senha atual pede o código ao novo endereço;
 * o código confirma a troca. Enquanto não confirmar, o e-mail atual continua valendo.
 */
export function EmailChangeForm({ onChanged }: { onChanged: () => void }) {
  const ready = useHydrated();
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const request = useForm<RequestValues>({
    resolver: zodResolver(requestEmailChangeSchema),
    defaultValues: { password: "", newEmail: "" },
  });
  const confirm = useForm<ConfirmValues>({
    resolver: zodResolver(confirmEmailChangeSchema),
    defaultValues: { code: "" },
  });

  async function onRequest(values: RequestValues) {
    setFormError(null);
    setNotice(null);
    try {
      await apiRequest("/users/me/email/request", { method: "POST", body: values });
      setPendingEmail(values.newEmail);
      setNotice("Enviamos um código para o novo e-mail.");
    } catch (error) {
      setFormError(applyApiError(error, request.setError));
    }
  }

  async function onConfirm(values: ConfirmValues) {
    setFormError(null);
    setNotice(null);
    try {
      await apiRequest<AccountView>("/users/me/email/confirm", {
        method: "POST",
        body: values,
      });
      setPendingEmail(null);
      request.reset();
      confirm.reset();
      setNotice("E-mail alterado.");
      onChanged();
    } catch (error) {
      setFormError(applyApiError(error, confirm.setError));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>E-mail</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <FormAlert message={formError} />
        <FormStatus message={notice} />

        {pendingEmail ? (
          <form
            method="post"
            noValidate
            onSubmit={confirm.handleSubmit(onConfirm)}
            className="flex flex-col gap-5"
            aria-label="Confirmar novo e-mail"
          >
            <p className="text-sm text-muted-foreground">
              Digite o código de 6 dígitos enviado para {pendingEmail}.
            </p>
            <FormField id="emailCode" label="Código" error={confirm.formState.errors.code?.message}>
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                {...confirm.register("code")}
              />
            </FormField>
            <Button type="submit" disabled={confirm.formState.isSubmitting || !ready}>
              Confirmar novo e-mail
            </Button>
          </form>
        ) : (
          <form
            method="post"
            noValidate
            onSubmit={request.handleSubmit(onRequest)}
            className="flex flex-col gap-5"
            aria-label="Solicitar troca de e-mail"
          >
            <FormField
              id="newEmail"
              label="Novo e-mail"
              error={request.formState.errors.newEmail?.message}
            >
              <Input type="email" autoComplete="email" {...request.register("newEmail")} />
            </FormField>
            <FormField
              id="emailPassword"
              label="Senha atual"
              error={request.formState.errors.password?.message}
            >
              <Input
                type="password"
                autoComplete="current-password"
                {...request.register("password")}
              />
            </FormField>
            <Button type="submit" disabled={request.formState.isSubmitting || !ready}>
              Enviar código
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
