"use client";

import { useHydrated } from "@/ui/patterns/use-hydrated";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/ui/components/button";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert, applyApiError } from "@/ui/patterns/form-feedback";
import { loginSchema } from "@/shared/contracts/account";
import { ApiError, apiRequest } from "@/shared/http/api-client";

type LoginValues = z.input<typeof loginSchema>;

/** Entrada com e-mail ou usuário. Mensagem genérica para credenciais inválidas (ADR-0012). */
export function LoginForm() {
  const ready = useHydrated();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    setNeedsVerification(false);
    try {
      await apiRequest("/auth/login", { method: "POST", body: values });
      router.push("/conta");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.code === "EMAIL_NOT_VERIFIED") {
        setNeedsVerification(true);
      }
      setFormError(applyApiError(error, setError, { identifier: "identifier" }));
    }
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-5"
      aria-label="Entrar"
    >
      <FormAlert message={formError} />
      {needsVerification ? (
        <p className="text-sm">
          <Link href="/verificar-email" className="text-primary underline underline-offset-4">
            Confirmar meu e-mail agora
          </Link>
        </p>
      ) : null}

      <FormField id="identifier" label="E-mail ou usuário" error={errors.identifier?.message}>
        <Input autoComplete="username" {...register("identifier")} />
      </FormField>

      <FormField id="password" label="Senha" error={errors.password?.message}>
        <Input type="password" autoComplete="current-password" {...register("password")} />
      </FormField>

      <Button type="submit" size="lg" disabled={isSubmitting || !ready}>
        {isSubmitting ? "Entrando..." : "Entrar"}
      </Button>

      <div className="flex flex-col gap-2 text-sm">
        <Link href="/recuperar-senha" className="text-primary underline underline-offset-4">
          Esqueci minha senha
        </Link>
        <Link href="/cadastro" className="text-muted-foreground underline underline-offset-4">
          Ainda não tenho conta
        </Link>
      </div>
    </form>
  );
}
