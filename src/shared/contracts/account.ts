import { z } from "zod";
import { digitsOnly, isValidCpf } from "@/shared/security/cpf";

/**
 * Contratos de entrada da conta. Os mesmos schemas valem no formulário
 * (cliente) e na rota (servidor), conforme AGENTS §7.
 */

export const usernamePattern = /^[a-z0-9_.]{3,30}$/;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Informe o e-mail.")
  .max(254, "E-mail muito longo.")
  .email("Informe um e-mail válido.");

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(usernamePattern, "Use de 3 a 30 letras minúsculas, números, ponto ou sublinhado.");

/** Política provisória de senha: 8 a 128 caracteres (ADR-0012). */
export const passwordSchema = z
  .string()
  .min(8, "A senha deve ter pelo menos 8 caracteres.")
  .max(128, "A senha deve ter no máximo 128 caracteres.");

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Informe o nome completo.")
  .max(160, "Nome muito longo.");

export const cpfSchema = z
  .string()
  .transform((value) => digitsOnly(value))
  .refine((digits) => isValidCpf(digits), "CPF inválido.");

export const birthDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a data no formato AAAA-MM-DD.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, "Data de nascimento inválida.")
  .refine((value) => value >= "1900-01-01", "Data de nascimento inválida.")
  .refine((value) => value <= todayIsoDate(), "A data de nascimento não pode estar no futuro.");

export const verificationCodeSchema = z.string().regex(/^\d{6}$/, "Informe o código de 6 dígitos.");

/** Preferências de acessibilidade conhecidas. Provisório até o design da Base44 (ADR-0012). */
export const accessibilitySchema = z
  .object({
    largeText: z.boolean().optional(),
    reduceMotion: z.boolean().optional(),
    highContrast: z.boolean().optional(),
  })
  .strict();

export function todayIsoDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export const signupSchema = z
  .object({
    fullName: fullNameSchema,
    birthDate: birthDateSchema,
    cpf: cpfSchema,
    email: emailSchema,
    username: usernameSchema,
    password: passwordSchema,
  })
  .strict();

export const verifyEmailSchema = z
  .object({ email: emailSchema, code: verificationCodeSchema })
  .strict();

export const resendVerificationSchema = z.object({ email: emailSchema }).strict();

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1, "Informe e-mail ou usuário.").max(254),
    password: z.string().min(1, "Informe a senha.").max(128),
  })
  .strict();

export const passwordResetRequestSchema = z.object({ email: emailSchema }).strict();

export const passwordResetConfirmSchema = z
  .object({
    email: emailSchema,
    code: verificationCodeSchema,
    newPassword: passwordSchema,
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe a senha atual.").max(128),
    newPassword: passwordSchema,
  })
  .strict();

/**
 * Atualização de perfil. CPF e data de nascimento não são editáveis:
 * `.strict()` rejeita esses campos com erro, em vez de ignorá-los.
 */
export const profileUpdateSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    username: usernameSchema.optional(),
    notificationsEnabled: z.boolean().optional(),
    accessibility: accessibilitySchema.optional(),
  })
  .strict();

export const requestEmailChangeSchema = z
  .object({
    password: z.string().min(1, "Informe a senha atual.").max(128),
    newEmail: emailSchema,
  })
  .strict();

export const confirmEmailChangeSchema = z.object({ code: verificationCodeSchema }).strict();

export const accountDeletionRequestSchema = z
  .object({ password: z.string().min(1, "Informe a senha atual.").max(128) })
  .strict();

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
