import { argon2id, hash, verify } from "argon2";

/**
 * Senhas com argon2id (ADR-0012). Nunca armazenar ou registrar a senha em claro.
 */

/**
 * Hash fictício verificado quando o identificador não existe, para que o tempo
 * de resposta não revele se a conta existe. Gerado uma vez por processo.
 */
let decoyHashPromise: Promise<string> | undefined;

export function hashPassword(password: string): Promise<string> {
  return hash(password, { type: argon2id });
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

/** Executa uma verificação de custo equivalente quando a conta não existe. */
export async function consumeDecoyVerification(password: string): Promise<void> {
  decoyHashPromise ??= hashPassword("decoy-password-for-timing");
  await verifyPassword(await decoyHashPromise, password);
}
