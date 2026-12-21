import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "@/shared/http/api-client";

/** Mensagem geral de erro de formulário, anunciada a leitores de tela. */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <p
      role="alert"
      className="rounded-md border border-destructive/60 bg-destructive/10 px-3 py-2 text-sm text-foreground"
    >
      {message}
    </p>
  );
}

/** Mensagem de sucesso não destrutiva, anunciada como status. */
export function FormStatus({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <p role="status" className="rounded-md border border-border px-3 py-2 text-sm">
      {message}
    </p>
  );
}

/**
 * Aplica erros da API aos campos do formulário. Campos desconhecidos (ou
 * sem campo) viram mensagem geral. `fieldMap` traduz nomes do servidor para
 * os nomes usados no formulário.
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldMap: Record<string, string> = {},
): string {
  if (!(error instanceof ApiError)) {
    return "Não foi possível concluir a operação. Tente novamente.";
  }

  for (const issue of error.fields) {
    const name = fieldMap[issue.field] ?? issue.field;
    setError(name as Path<T>, { type: "server", message: issue.message });
  }

  return error.message;
}
