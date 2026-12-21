import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { hmacHex, type SecurityKeys } from "@/shared/security/keys";

export type VerificationPurpose = "email" | "password_reset" | "email_change";

/** Token de sessão: 32 bytes aleatórios, em base64url. Vai ao cookie, nunca ao banco em claro. */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256 do token de sessão, o que é armazenado em `sessions.token_hash`. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Código de seis dígitos gerado com CSPRNG (ADR-0008). */
export function generateVerificationCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/**
 * HMAC do código, vinculado à finalidade e ao usuário. Um código de recuperação
 * não serve para confirmar e-mail, e vice-versa.
 */
export function hashVerificationCode(
  keys: SecurityKeys,
  purpose: VerificationPurpose,
  userId: string,
  code: string,
): string {
  return hmacHex(keys.codeHmac, `${purpose}:${userId}:${code}`);
}

/** Comparação em tempo constante de dois hashes hexadecimais de mesmo tamanho. */
export function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");

  return left.length === right.length && timingSafeEqual(left, right);
}
