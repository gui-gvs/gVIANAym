"use client";

import { useHydrated } from "@/ui/patterns/use-hydrated";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert, FormStatus, applyApiError } from "@/ui/patterns/form-feedback";
import { z } from "zod";
import { fullNameSchema, usernameSchema } from "@/shared/contracts/account";
import { apiRequest } from "@/shared/http/api-client";
import type { AccountView } from "@/shared/contracts/views";

const profileFormSchema = z.object({
  fullName: fullNameSchema,
  username: usernameSchema,
  notificationsEnabled: z.boolean(),
  largeText: z.boolean(),
  reduceMotion: z.boolean(),
  highContrast: z.boolean(),
});

type ProfileValues = z.input<typeof profileFormSchema>;

/** Edição de nome, usuário, notificações e acessibilidade. CPF e nascimento não são editáveis. */
export function ProfileForm({
  account,
  onSaved,
}: {
  account: AccountView;
  onSaved: (account: AccountView) => void;
}) {
  const ready = useHydrated();
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      fullName: account.fullName,
      username: account.username,
      notificationsEnabled: account.notificationsEnabled,
      largeText: account.accessibility.largeText ?? false,
      reduceMotion: account.accessibility.reduceMotion ?? false,
      highContrast: account.accessibility.highContrast ?? false,
    },
  });

  async function onSubmit(values: ProfileValues) {
    setFormError(null);
    setNotice(null);
    try {
      const updated = await apiRequest<AccountView>("/users/me", {
        method: "PATCH",
        body: {
          fullName: values.fullName,
          username: values.username,
          notificationsEnabled: values.notificationsEnabled,
          accessibility: {
            largeText: values.largeText,
            reduceMotion: values.reduceMotion,
            highContrast: values.highContrast,
          },
        },
      });
      setNotice("Perfil salvo.");
      onSaved(updated);
    } catch (error) {
      setFormError(applyApiError(error, setError));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Perfil</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          method="post"
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-5"
          aria-label="Editar perfil"
        >
          <FormAlert message={formError} />
          <FormStatus message={notice} />

          <FormField id="fullName" label="Nome completo" error={errors.fullName?.message}>
            <Input autoComplete="name" {...register("fullName")} />
          </FormField>

          <FormField id="username" label="Usuário" error={errors.username?.message}>
            <Input autoComplete="username" {...register("username")} />
          </FormField>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-sm font-medium">Preferências</legend>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                {...register("notificationsEnabled")}
              />
              Receber notificações
            </label>
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" className="size-4 accent-primary" {...register("largeText")} />
              Texto maior
            </label>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                {...register("reduceMotion")}
              />
              Reduzir animações
            </label>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                {...register("highContrast")}
              />
              Alto contraste
            </label>
          </fieldset>

          <div className="flex flex-col gap-2 text-sm text-muted-foreground">
            <p>CPF: {account.cpfMasked}</p>
            <p>Data de nascimento: {formatDate(account.birthDate)}</p>
            <p>E-mail: {account.email}</p>
          </div>

          <Button type="submit" disabled={isSubmitting || !isDirty || !ready}>
            {isSubmitting ? "Salvando..." : "Salvar perfil"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}
