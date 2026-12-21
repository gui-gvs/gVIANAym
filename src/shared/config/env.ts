import { z } from "zod";

/**
 * Variáveis de ambiente do servidor, validadas na primeira leitura.
 * Nomes e descrições estão em `.env.example`. Valores nunca são
 * registrados em logs nem incluídos em mensagens de erro.
 */

/** Modo de entrega de e-mails. Ver ADR-0012 (outbox) e ADR-0014 (demo). */
export type MailTransport = "smtp" | "outbox" | "demo" | "unavailable";

/**
 * Configuração ausente ou inválida. Erro dedicado para que a camada HTTP
 * responda 503 com o nome das variáveis, e não um 500 genérico.
 */
export class EnvConfigError extends Error {
  readonly invalidVariables: readonly string[];

  constructor(invalidVariables: readonly string[]) {
    super(
      `Configuração de ambiente inválida: ${invalidVariables.join(", ")}. Consulte .env.example.`,
    );
    this.name = "EnvConfigError";
    this.invalidVariables = invalidVariables;
  }
}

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
    /** Como os e-mails são entregues. Padrão: ver `resolveMailTransport`. */
    MAIL_TRANSPORT: z.enum(["smtp", "outbox", "demo", "unavailable"]).optional(),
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
    const transport = resolveMailTransport(env);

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
    if (transport === "demo" && env.NODE_ENV === "production") {
      ctx.addIssue({
        code: "custom",
        path: ["MAIL_TRANSPORT"],
        message: "demo não é permitido em produção: códigos ficariam visíveis na interface",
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
 * Transporte efetivo. Sem MAIL_TRANSPORT: smtp se SMTP_URL existir; fora de
 * produção, demo (simulação de e-mail, ADR-0014); em produção, unavailable.
 */
export function resolveMailTransport(
  env: Pick<ServerEnv, "MAIL_TRANSPORT" | "SMTP_URL" | "NODE_ENV">,
): MailTransport {
  if (env.MAIL_TRANSPORT) return env.MAIL_TRANSPORT;
  if (env.SMTP_URL) return "smtp";
  return env.NODE_ENV === "production" ? "unavailable" : "demo";
}

/**
 * Lê e valida o ambiente do servidor. Falha com EnvConfigError que cita
 * apenas os NOMES das variáveis inválidas.
 */
export function getServerEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse(source);

  if (!parsed.success) {
    const invalid = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new EnvConfigError(invalid);
  }

  return parsed.data;
}
