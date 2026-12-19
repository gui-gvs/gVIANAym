import type { z } from "zod";
import { AppError } from "@/shared/errors/app-error";

/**
 * Valida a entrada com um schema Zod e lança AppError de validação
 * com os campos inválidos. Os mesmos schemas valem no cliente e no servidor.
 */
export function parseOrThrow<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);

  if (!result.success) {
    throw new AppError("VALIDATION_ERROR", "Dados inválidos.", {
      fields: result.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join(".") : "root",
        message: issue.message,
      })),
    });
  }

  return result.data;
}
