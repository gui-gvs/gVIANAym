"use client";

import { useHydrated } from "@/ui/patterns/use-hydrated";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/ui/components/button";
import { Input } from "@/ui/components/input";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert, applyApiError } from "@/ui/patterns/form-feedback";
import { signupSchema } from "@/shared/contracts/account";
import { apiRequest } from "@/shared/http/api-client";

type SignupValues = z.input<typeof signupSchema>;

/** Cadastro. Validação no cliente com o mesmo schema usado pela rota (AGENTS §7). */
export function SignupForm() {
  const ready = useHydrated();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { fullName: "", birthDate: "", cpf: "", email: "", username: "", password: "" },
  });

  async function onSubmit(values: SignupValues) {
    setFormError(null);
    try {
      const result = await apiRequest<{ email: string }>("/auth/signup", {
        method: "POST",
        body: values,
      });
      router.push(`/verificar-email?email=${encodeURIComponent(result.email)}`);
    } catch (error) {
      setFormError(applyApiError(error, setError));
    }
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-5"
      aria-label="Criar conta"
    >
      <FormAlert message={formError} />

      <FormField id="fullName" label="Nome completo" error={errors.fullName?.message}>
        <Input autoComplete="name" {...register("fullName")} />
      </FormField>

      <FormField
        id="birthDate"
        label="Data de nascimento"
        hint="Usada para validar seu cadastro."
        error={errors.birthDate?.message}
      >
        <Input type="date" {...register("birthDate")} />
      </FormField>

      <FormField
        id="cpf"
        label="CPF"
        hint="Somente números. Armazenado de forma cifrada."
        error={errors.cpf?.message}
      >
        <Input inputMode="numeric" autoComplete="off" {...register("cpf")} />
      </FormField>

      <FormField id="email" label="E-mail" error={errors.email?.message}>
        <Input type="email" autoComplete="email" {...register("email")} />
      </FormField>

      <FormField
        id="username"
        label="Usuário"
        hint="De 3 a 30 letras minúsculas, números, ponto ou sublinhado."
        error={errors.username?.message}
      >
        <Input autoComplete="username" {...register("username")} />
      </FormField>

      <FormField
        id="password"
        label="Senha"
        hint="Pelo menos 8 caracteres."
        error={errors.password?.message}
      >
        <Input type="password" autoComplete="new-password" {...register("password")} />
      </FormField>

      <Button type="submit" size="lg" disabled={isSubmitting || !ready}>
        {isSubmitting ? "Criando conta..." : "Criar conta"}
      </Button>
    </form>
  );
}
