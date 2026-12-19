import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/shared/errors/app-error";
import { logger } from "@/shared/logging/logger";

/**
 * Envolve um Route Handler para que todo erro vire a mesma resposta JSON.
 * Erros inesperados são registrados sem detalhes sensíveis.
 * Route Handlers não contêm regra de negócio (ARQUITETURA.md §4.2).
 */
export function withErrorHandling<TArgs extends unknown[]>(
  handler: (...args: TArgs) => Promise<Response> | Response,
) {
  return async (...args: TArgs): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      const { status, body } = toErrorResponse(error);

      if (error instanceof AppError) {
        logger.warn({ event: "request.rejected", code: error.code });
      } else {
        logger.error({ event: "request.failed", code: "INTERNAL_ERROR" });
      }

      return NextResponse.json(body, { status });
    }
  };
}
