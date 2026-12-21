import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/shared/errors/app-error";
import { EnvConfigError } from "@/shared/config/env";
import { logger } from "@/shared/logging/logger";

/**
 * Envolve um Route Handler para que todo erro vire a mesma resposta JSON.
 * Erros inesperados são registrados com um diagnóstico seguro (código de erro,
 * nunca a mensagem). Route Handlers não contêm regra de negócio (ARQUITETURA.md §4.2).
 */
export function withErrorHandling<TArgs extends unknown[]>(
  handler: (...args: TArgs) => Promise<Response> | Response,
) {
  return async (...args: TArgs): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof EnvConfigError) {
        logger.error({
          event: "config.invalid",
          code: "SERVICE_UNAVAILABLE",
          detail: error.invalidVariables.join(","),
        });
        return NextResponse.json(
          {
            error: {
              code: "SERVICE_UNAVAILABLE",
              message: "Configuração do servidor incompleta. Veja as variáveis em .env.example.",
            },
          },
          { status: 503 },
        );
      }

      const { status, body } = toErrorResponse(error);

      if (error instanceof AppError) {
        logger.warn({ event: "request.rejected", code: error.code });
      } else {
        logger.error({
          event: "request.failed",
          code: "INTERNAL_ERROR",
          detail: describeFailure(error),
        });
      }

      return NextResponse.json(body, { status });
    }
  };
}

const safeCode = /^[A-Z0-9_]{3,20}$/;

/**
 * Código técnico da falha mais interna da cadeia de causas: SQLSTATE do
 * PostgreSQL (ex.: 42P01, tabela inexistente) ou código de rede (ex.: ECONNREFUSED).
 * Não inclui mensagens.
 */
export function describeFailure(error: unknown): string {
  let current: unknown = error;
  let found: string | undefined;

  for (let depth = 0; depth < 5 && current instanceof Object; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string" && safeCode.test(code)) {
      found = code;
    }
    current = (current as { cause?: unknown }).cause;
  }

  if (found) return `code=${found}`;
  return error instanceof Error ? `name=${error.name}` : "name=unknown";
}
