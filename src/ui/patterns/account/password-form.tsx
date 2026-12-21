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
import { changePasswordSchema } from "@/shared/contracts/account";
import { apiRequest } from "@/shared/http/api-client";

type PasswordValues = z.input<typeof changePasswordSchema>;

/** Troca de senha. Exige a senha atual e encerra as outras sessões (ADR-0012). */
export function PasswordForm() {
  const ready = useHydrated();
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });

  async function onSubmit(values: PasswordValues) {
    setFormError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ revokedSessions: number }>("/users/me/password", {
        method: "POST",
        body: values,
      });
      reset();
      setNotice(
        result.revokedSessions > 0
          ? `Senha alterada. ${result.revokedSessions} outra(s) sessão(ões) foram encerradas.`
          : "Senha alterada.",
      );
    } catch (error) {
      // O servidor aponta a senha atual pelo campo "password".
      setFormError(applyApiError(error, setError, { password: "currentPassword" }));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Senha</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          method="post"
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-5"
          aria-label="Alterar senha"
        >
          <FormAlert message={formError} />
          <FormStatus message={notice} />

          <FormField
            id="currentPassword"
            label="Senha atual"
            error={errors.currentPassword?.message}
          >
            <Input
              type="password"
              autoComplete="current-password"
              {...register("currentPassword")}
            />
          </FormField>

          <FormField
            id="newPassword"
            label="Nova senha"
            hint="Pelo menos 8 caracteres."
            error={errors.newPassword?.message}
          >
            <Input type="password" autoComplete="new-password" {...register("newPassword")} />
          </FormField>

          <Button type="submit" disabled={isSubmitting || !ready}>
            {isSubmitting ? "Alterando..." : "Alterar senha"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
