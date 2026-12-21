"use client";

import { useHydrated } from "@/ui/patterns/use-hydrated";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/ui/components/button";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert, FormStatus, applyApiError } from "@/ui/patterns/form-feedback";
import { verifyEmailSchema } from "@/shared/contracts/account";
import { apiRequest } from "@/shared/http/api-client";
import { DemoInbox } from "@/ui/patterns/auth/demo-inbox";

type VerifyValues = z.input<typeof verifyEmailSchema>;

/** Intervalo de reenvio exibido na tela. O servidor também impõe 60 s (ADR-0008). */
const RESEND_SECONDS = 60;

export function VerifyEmailForm({ initialEmail }: { initialEmail: string }) {
  const ready = useHydrated();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    control,
    formState: { errors, isSubmitting },
  } = useForm<VerifyValues>({
    resolver: zodResolver(verifyEmailSchema),
    defaultValues: { email: initialEmail, code: "" },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const watchedEmail = useWatch({ control, name: "email" }) ?? "";

  async function onSubmit(values: VerifyValues) {
    setFormError(null);
    try {
      await apiRequest("/auth/verify-email", { method: "POST", body: values });
      router.push("/conta");
      router.refresh();
    } catch (error) {
      setFormError(applyApiError(error, setError));
    }
  }

  async function resend() {
    setFormError(null);
    const email = getValues("email");
    if (!email) {
      setError("email", { type: "manual", message: "Informe o e-mail para reenviar o código." });
      return;
    }
    try {
      const result = await apiRequest<{ message: string }>("/auth/resend-verification", {
        method: "POST",
        body: { email },
      });
      setNotice(result.message);
      setCooldown(RESEND_SECONDS);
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
        aria-label="Confirmar e-mail"
      >
        <FormAlert message={formError} />
        <FormStatus message={notice} />

        <FormField id="email" label="E-mail" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register("email")} />
        </FormField>

        <FormField
          id="code"
          label="Código de 6 dígitos"
          hint="O código vale por 10 minutos e aceita até 5 tentativas."
          error={errors.code?.message}
        >
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            {...register("code")}
          />
        </FormField>

        <Button type="submit" size="lg" disabled={isSubmitting || !ready}>
          {isSubmitting ? "Confirmando..." : "Confirmar e entrar"}
        </Button>

        <Button type="button" variant="outline" onClick={resend} disabled={cooldown > 0}>
          {cooldown > 0 ? `Reenviar código em ${cooldown} s` : "Reenviar código"}
        </Button>
      </form>
      <DemoInbox email={watchedEmail} />
    </>
  );
}
