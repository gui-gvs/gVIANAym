import type { DbOrTx } from "@/db/client";
import { AppError } from "@/shared/errors/app-error";
import type { AppDeps } from "@/shared/deps";
import {
  hashVerificationCode,
  generateVerificationCode,
  safeEqualHex,
  type VerificationPurpose,
} from "@/shared/security/tokens";
import {
  closeOpenCodes,
  consumeCode,
  findLastSentAt,
  incrementCodeAttempts,
  insertCode,
  lockLatestOpenCode,
} from "@/modules/auth/repository";
import {
  MAX_CODE_ATTEMPTS,
  codeExpiresAt,
  isCodeExpired,
  secondsUntilResend,
} from "@/modules/auth/rules";

/**
 * Emissão e consumo de códigos de seis dígitos (ADR-0008, ADR-0012).
 *
 * `consumeVerificationCode` não lança erro para código errado: devolve o
 * resultado. Assim o contador de tentativas é gravado mesmo quando a resposta
 * é de falha, o que não aconteceria se a transação fosse desfeita por exceção.
 */

export type CodeOutcome =
  | { outcome: "ok"; targetEmail: string }
  | { outcome: "invalid" }
  | { outcome: "expired" }
  | { outcome: "locked" };

/** Gera e grava um novo código, invalidando os anteriores. Retorna o código em claro para envio. */
export async function issueVerificationCode(
  deps: AppDeps,
  tx: DbOrTx,
  params: { userId: string; purpose: VerificationPurpose; targetEmail: string },
): Promise<string> {
  const now = deps.clock();
  const lastSentAt = await findLastSentAt(tx, params.userId, params.purpose);
  const wait = secondsUntilResend(lastSentAt, now);

  if (wait > 0) {
    throw new AppError("RATE_LIMITED", `Aguarde ${wait} segundos antes de pedir um novo código.`);
  }

  const code = generateVerificationCode();

  await closeOpenCodes(tx, params.userId, params.purpose, now);
  await insertCode(tx, {
    userId: params.userId,
    purpose: params.purpose,
    targetEmail: params.targetEmail,
    codeHash: hashVerificationCode(deps.keys, params.purpose, params.userId, code),
    expiresAt: codeExpiresAt(now),
    now,
  });

  return code;
}

/** Confere o código mais recente em aberto e o marca como usado se estiver correto. */
export async function consumeVerificationCode(
  deps: AppDeps,
  tx: DbOrTx,
  params: { userId: string; purpose: VerificationPurpose; code: string },
): Promise<CodeOutcome> {
  const now = deps.clock();
  const row = await lockLatestOpenCode(tx, params.userId, params.purpose);

  if (!row) {
    return { outcome: "invalid" };
  }
  if (row.attempts >= MAX_CODE_ATTEMPTS) {
    return { outcome: "locked" };
  }
  if (isCodeExpired(row.expiresAt, now)) {
    return { outcome: "expired" };
  }

  const expected = hashVerificationCode(deps.keys, params.purpose, params.userId, params.code);

  if (!safeEqualHex(row.codeHash, expected)) {
    const attempts = await incrementCodeAttempts(tx, row.id);
    return { outcome: attempts >= MAX_CODE_ATTEMPTS ? "locked" : "invalid" };
  }

  await consumeCode(tx, row.id, now);
  return { outcome: "ok", targetEmail: row.targetEmail };
}

/** Converte um resultado negativo em erro de API com mensagem segura. */
export function codeOutcomeToError(outcome: Exclude<CodeOutcome, { outcome: "ok" }>): AppError {
  switch (outcome.outcome) {
    case "expired":
      return new AppError("CODE_INVALID", "Este código expirou. Solicite um novo código.");
    case "locked":
      return new AppError(
        "RATE_LIMITED",
        "Muitas tentativas com este código. Solicite um novo código.",
      );
    case "invalid":
      return new AppError("CODE_INVALID", "Código inválido ou já utilizado.");
  }
}
