import type { ZodType } from "zod";
import { AppError } from "@/shared/errors/app-error";
import { parseOrThrow } from "@/shared/validation/parse";

/**
 * Leitura de corpo JSON. Exigir `application/json` também é a defesa contra
 * CSRF usada pela aplicação: formulários HTML simples não conseguem enviá-lo
 * sem uma requisição de pré-verificação (ADR-0012).
 */
export function assertJsonRequest(request: Request): void {
  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new AppError("VALIDATION_ERROR", "Envie os dados no formato JSON.");
  }
}

export async function readJson(request: Request): Promise<unknown> {
  assertJsonRequest(request);

  try {
    return await request.json();
  } catch (cause) {
    throw new AppError("VALIDATION_ERROR", "O corpo da requisição não é um JSON válido.", {
      cause,
    });
  }
}

/** Lê o corpo JSON e valida com o schema informado. */
export async function readValidJson<T extends ZodType>(request: Request, schema: T) {
  return parseOrThrow(schema, await readJson(request));
}
