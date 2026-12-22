/**
 * Cliente HTTP da interface para a API /api/v1. Converte o formato de erro
 * da API (`{ error: { code, message, fields } }`) em `ApiError`, que os
 * formulários usam para mostrar mensagens e erros por campo.
 *
 * Mutações enviam `Content-Type: application/json`, exigido pelo servidor
 * como defesa contra CSRF (ADR-0012).
 */

export interface FieldIssue {
  field: string;
  message: string;
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fields: FieldIssue[];

  constructor(code: string, message: string, status: number, fields: FieldIssue[] = []) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.fields = fields;
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export async function apiRequest<T>(
  path: string,
  options: { method?: Method; body?: unknown } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: string | undefined;

  if (method !== "GET") {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body ?? {});
  }

  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, { method, headers, body, cache: "no-store" });
  } catch {
    throw new ApiError(
      "SERVICE_UNAVAILABLE",
      "Não foi possível conectar. Verifique sua conexão e tente novamente.",
      0,
    );
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = (data as { error?: { code?: string; message?: string; fields?: FieldIssue[] } })
      ?.error;
    throw new ApiError(
      error?.code ?? "INTERNAL_ERROR",
      error?.message ?? "Erro inesperado. Tente novamente.",
      response.status,
      error?.fields ?? [],
    );
  }

  return data as T;
}
