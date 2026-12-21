import { eq } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { loginThrottles } from "@/db/schema";
import { AppError } from "@/shared/errors/app-error";
import { hmacHex, type SecurityKeys } from "@/shared/security/keys";
import { LOGIN_LOCK_MS, LOGIN_MAX_FAILURES, LOGIN_WINDOW_MS } from "@/modules/auth/rules";

/**
 * Limite de tentativas de login por identificador (ADR-0013).
 *
 * - Vale para qualquer identificador, existindo ou não a conta, para que a
 *   resposta não revele se o e-mail ou usuário está cadastrado.
 * - Após LOGIN_MAX_FAILURES falhas dentro da janela, o identificador fica
 *   bloqueado por LOGIN_LOCK_MS. O estado vive no banco, então vale com
 *   várias instâncias da aplicação.
 * - Trade-off conhecido: um atacante pode bloquear temporariamente a entrada
 *   de uma conta conhecida. Limite por IP, que mitigaria isso, depende de
 *   cabeçalhos de proxy ainda não definidos (ADR-0013).
 */

export function throttleKey(keys: SecurityKeys, identifier: string): string {
  return hmacHex(keys.loginThrottle, identifier.trim().toLowerCase());
}

/** Lança RATE_LIMITED se o identificador estiver bloqueado no instante `now`. */
export async function assertLoginAllowed(db: DbOrTx, key: string, now: Date): Promise<void> {
  const [row] = await db
    .select({ lockedUntil: loginThrottles.lockedUntil })
    .from(loginThrottles)
    .where(eq(loginThrottles.keyHash, key))
    .limit(1);

  if (row?.lockedUntil && row.lockedUntil > now) {
    throw new AppError(
      "RATE_LIMITED",
      "Muitas tentativas de entrada. Aguarde alguns minutos e tente novamente.",
    );
  }
}

/**
 * Registra uma falha. A transação com `FOR UPDATE` impede que duas falhas
 * simultâneas percam uma contagem. Deve ser chamada fora de transações que
 * serão revertidas, senão a falha também seria revertida.
 */
export async function recordLoginFailure(db: DbOrTx, key: string, now: Date): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(loginThrottles)
      .where(eq(loginThrottles.keyHash, key))
      .for("update")
      .limit(1);

    // Sem registro, ou com janela vencida, começa uma nova contagem.
    const startsNewWindow =
      !row || now.getTime() - row.windowStartedAt.getTime() >= LOGIN_WINDOW_MS;
    const failures = !row || startsNewWindow ? 1 : row.failures + 1;
    const windowStartedAt = !row || startsNewWindow ? now : row.windowStartedAt;
    const lockedUntil =
      failures >= LOGIN_MAX_FAILURES ? new Date(now.getTime() + LOGIN_LOCK_MS) : null;
    const values = { keyHash: key, failures, windowStartedAt, lockedUntil };

    if (row) {
      await tx.update(loginThrottles).set(values).where(eq(loginThrottles.keyHash, key));
    } else {
      await tx.insert(loginThrottles).values(values);
    }
  });
}

/** Limpa a contagem após login bem-sucedido. */
export async function clearLoginFailures(db: DbOrTx, key: string): Promise<void> {
  await db.delete(loginThrottles).where(eq(loginThrottles.keyHash, key));
}
