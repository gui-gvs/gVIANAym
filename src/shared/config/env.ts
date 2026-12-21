import { z } from "zod";

/**
 * Variáveis de ambiente do servidor, validadas na primeira leitura.
 * Nomes e descrições estão em `.env.example`. Valores nunca são
 * registrados em logs nem incluídos em mensagens de erro.
 */
const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z
      .string()
      .min(1)
      .refine((value) => /^postgres(ql)?:\/\//.test(value), {
        message: "deve começar com postgres:// ou postgresql://",
      }),
    /** Segredo-mestre. Deriva as chaves de HMAC e de cifragem (ADR-0012). */
    APP_SECRET: z.string().min(32, { message: "deve ter pelo menos 32 caracteres" }),
    /** Duração da sessão em dias. Valor provisório (ADR-0012). */
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
    /** Como os e-mails são entregues. Padrão: smtp se SMTP_URL existir, senão unavailable. */
    MAIL_TRANSPORT: z.enum(["smtp", "outbox", "unavailable"]).optional(),
    SMTP_URL: z
      .string()
      .refine((value) => /^smtps?:\/\//.test(value), {
        message: "deve começar com smtp:// ou smtps://",
      })
      .optional(),
    MAIL_FROM: z.string().email().optional(),
    /** Caixa de saída em arquivos, apenas para desenvolvimento e testes (ADR-0012). */
    MAIL_OUTBOX_DIR: z.string().min(1).optional(),
  })
  .superRefine((env, ctx) => {
    const transport = env.MAIL_TRANSPORT ?? (env.SMTP_URL ? "smtp" : "unavailable");

    if (transport === "smtp" && !env.SMTP_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["SMTP_URL"],
        message: "obrigatória quando MAIL_TRANSPORT=smtp",
      });
    }
    if (transport === "smtp" && !env.MAIL_FROM) {
      ctx.addIssue({
        code: "custom",
        path: ["MAIL_FROM"],
        message: "obrigatória quando há envio por SMTP",
      });
    }
    if (transport === "outbox") {
      if (env.NODE_ENV === "production") {
        ctx.addIssue({
          code: "custom",
          path: ["MAIL_TRANSPORT"],
          message: "outbox não é permitida em produção",
        });
      }
      if (!env.MAIL_OUTBOX_DIR) {
        ctx.addIssue({
          code: "custom",
          path: ["MAIL_OUTBOX_DIR"],
          message: "obrigatória quando MAIL_TRANSPORT=outbox",
        });
      }
    }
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
