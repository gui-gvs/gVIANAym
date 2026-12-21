/**
 * Regras de autenticação em funções puras (ARQUITETURA §6, `rules.ts`).
 * Os valores seguem ADR-0008 (códigos) e ADR-0012 (sessões). Não há acesso a banco aqui.
 */

export const CODE_VALIDITY_MS = 10 * 60 * 1000;
export const RESEND_INTERVAL_MS = 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;
export const ACCOUNT_RECOVERY_DAYS = 7;
/** Limite de tentativas de login por identificador (ADR-0013). */
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

export function codeExpiresAt(now: Date): Date {
  return new Date(now.getTime() + CODE_VALIDITY_MS);
}

/** Segundos que faltam para um novo envio, ou 0 se já é possível reenviar. */
export function secondsUntilResend(lastSentAt: Date | undefined, now: Date): number {
  if (!lastSentAt) {
    return 0;
  }

  const remaining = lastSentAt.getTime() + RESEND_INTERVAL_MS - now.getTime();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

export function isCodeExpired(expiresAt: Date, now: Date): boolean {
  return expiresAt.getTime() <= now.getTime();
}

export function sessionExpiresAt(now: Date, ttlDays: number): Date {
  return new Date(now.getTime() + ttlDays * DAY_MS);
}

/** Data limite para desistir da exclusão: sete dias após o pedido (AGENTS §6). */
export function deletionDeadline(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + ACCOUNT_RECOVERY_DAYS * DAY_MS);
}

/** Interpreta o cabeçalho Cookie e devolve o valor de um cookie pelo nome. */
export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) {
    return undefined;
  }

  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      return decodeURIComponent(rest.join("="));
    }
  }

  return undefined;
}
