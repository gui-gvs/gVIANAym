"use client";

import { useHydrated } from "@/ui/patterns/use-hydrated";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/ui/components/button";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert, FormStatus, applyApiError } from "@/ui/patterns/form-feedback";
import {
  emailSchema,
  passwordResetRequestSchema,
  passwordSchema,
  verificationCodeSchema,
} from "@/shared/contracts/account";
import { apiRequest } from "@/shared/http/api-client";
import { DemoInbox } from "@/ui/patterns/auth/demo-inbox";

/** Passo 1: pedir o código. A resposta é sempre a mesma (ADR-0012). */
export function PasswordResetRequestForm() {
  const ready = useHydrated();
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof passwordResetRequestSchema>>({
    resolver: zodResolver(passwordResetRequestSchema),
    defaultValues: { email: "" },
  });

  const watchedEmail = useWatch({ control, name: "email" }) ?? "";

  async function onSubmit(values: z.input<typeof passwordResetRequestSchema>) {
    setFormError(null);
    try {
      const result = await apiRequest<{ message: string }>("/auth/password-reset/request", {
        method: "POST",
        body: values,
      });
      setEmail(values.email);
      setNotice(result.message);
    } catch (error) {
      setFormError(applyApiError(error, setError));
    }
  }

  return (
    <>
      <form
        method="post"
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-5"
        aria-label="Recuperar senha"
      >
        <FormAlert message={formError} />
        <FormStatus message={notice} />

        <FormField id="email" label="E-mail da conta" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register("email")} />
        </FormField>

        <Button type="submit" size="lg" disabled={isSubmitting || !ready}>
          {isSubmitting ? "Enviando..." : "Enviar código"}
        </Button>

        {notice ? (
          <Link
            href={`/recuperar-senha/redefinir?email=${encodeURIComponent(email)}`}
            className="text-sm text-primary underline underline-offset-4"
          >
            Já tenho o código
          </Link>
        ) : null}
      </form>
      {notice ? <DemoInbox email={watchedEmail} /> : null}
    </>
  );
}

const resetFormSchema = z
  .object({
    email: emailSchema,
    code: verificationCodeSchema,
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "As senhas não coincidem.",
  });

type ResetValues = z.input<typeof resetFormSchema>;

/** Passo 2: código + nova senha. Troca de senha encerra todas as sessões (ADR-0012). */
export function PasswordResetConfirmForm({ initialEmail }: { initialEmail: string }) {
  const ready = useHydrated();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetFormSchema),
    defaultValues: { email: initialEmail, code: "", newPassword: "", confirmPassword: "" },
  });

  const watchedEmail = useWatch({ control, name: "email" }) ?? "";

  async function onSubmit(values: ResetValues) {
    setFormError(null);
    try {
      await apiRequest("/auth/password-reset/confirm", {
        method: "POST",
        body: { email: values.email, code: values.code, newPassword: values.newPassword },
      });
      setDone(true);
      router.refresh();
    } catch (error) {
      setFormError(applyApiError(error, setError, { newPassword: "newPassword" }));
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <FormStatus message="Senha redefinida. Entre com a nova senha." />
        <Button asChild size="lg">
          <Link href="/entrar">Ir para entrar</Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <form
        method="post"
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-5"
        aria-label="Redefinir senha"
      >
        <FormAlert message={formError} />

        <FormField id="email" label="E-mail da conta" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register("email")} />
        </FormField>

        <FormField
          id="code"
          label="Código de 6 dígitos"
          hint="Vale por 10 minutos e aceita até 5 tentativas."
          error={errors.code?.message}
        >
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            {...register("code")}
          />
        </FormField>

        <FormField id="newPassword" label="Nova senha" error={errors.newPassword?.message}>
          <Input type="password" autoComplete="new-password" {...register("newPassword")} />
        </FormField>

        <FormField
          id="confirmPassword"
          label="Confirme a nova senha"
          error={errors.confirmPassword?.message}
        >
          <Input type="password" autoComplete="new-password" {...register("confirmPassword")} />
        </FormField>

        <Button type="submit" size="lg" disabled={isSubmitting || !ready}>
          {isSubmitting ? "Salvando..." : "Redefinir senha"}
        </Button>
      </form>
      <DemoInbox email={watchedEmail} />
    </>
  );
}
