/**
 * Erros de aplicação com formato único para a API.
 * Mensagens são seguras para o cliente. Detalhes internos ficam em `cause`
 * e nunca são enviados na resposta.
 */

export const errorCodes = [
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "EMAIL_NOT_VERIFIED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "CODE_INVALID",
  "RATE_LIMITED",
  "SERVICE_UNAVAILABLE",
  "INTERNAL_ERROR",
] as const;

export type ErrorCode = (typeof errorCodes)[number];

const statusByCode: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  CODE_INVALID: 400,
  UNAUTHENTICATED: 401,
  EMAIL_NOT_VERIFIED: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
};

export interface FieldError {
  field: string;
  message: string;
}

export interface AppErrorOptions {
  fields?: FieldError[];
  cause?: unknown;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fields: FieldError[];

  constructor(code: ErrorCode, message: string, options: AppErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = "AppError";
    this.code = code;
    this.status = statusByCode[code];
    this.fields = options.fields ?? [];
  }
}

export const internalErrorMessage = "Erro interno. Tente novamente mais tarde.";

export interface ErrorResponseBody {
  error: {
    code: ErrorCode;
    message: string;
    fields?: FieldError[];
  };
}

/** Converte qualquer erro lançado em status HTTP e corpo JSON seguros. */
export function toErrorResponse(error: unknown): { status: number; body: ErrorResponseBody } {
  if (error instanceof AppError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.fields.length > 0 ? { fields: error.fields } : {}),
        },
      },
    };
  }

  return {
    status: statusByCode.INTERNAL_ERROR,
    body: {
      error: {
        code: "INTERNAL_ERROR",
        message: internalErrorMessage,
      },
    },
  };
}
