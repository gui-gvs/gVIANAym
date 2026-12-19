import { z } from "zod";

/**
 * Variáveis de ambiente do servidor, validadas na primeira leitura.
 * Nomes e descrições estão em `.env.example`. Valores nunca são
 * registrados em logs nem incluídos em mensagens de erro.
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z
    .string()
    .min(1)
    .refine((value) => /^postgres(ql)?:\/\//.test(value), {
      message: "deve começar com postgres:// ou postgresql://",
    }),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Lê e valida o ambiente do servidor. Falha de forma explícita, citando
 * apenas os NOMES das variáveis inválidas.
 */
export function getServerEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse(source);

  if (!parsed.success) {
    const invalid = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new Error(
      `Configuração de ambiente inválida: ${invalid.join(", ")}. Consulte .env.example.`,
    );
  }

  return parsed.data;
}
