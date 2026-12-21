import { createHmac, hkdfSync } from "node:crypto";

/**
 * Chaves separadas por finalidade, derivadas de APP_SECRET com HKDF-SHA256.
 * Uma chave comprometida não serve para outra finalidade (ADR-0012).
 */
export interface SecurityKeys {
  /** HMAC do CPF, usado apenas para unicidade. */
  readonly cpfHash: Buffer;
  /** Chave AES-256-GCM do CPF cifrado. */
  readonly cpfCipher: Buffer;
  /** HMAC dos códigos de verificação. */
  readonly codeHmac: Buffer;
  /** HMAC do identificador de login, usado só para limitar tentativas (ADR-0013). */
  readonly loginThrottle: Buffer;
}

const minimumSecretLength = 32;

function derive(secret: string, purpose: string): Buffer {
  return Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(secret, "utf8"),
      Buffer.from("gvianaym"),
      `gvianaym:${purpose}`,
      32,
    ),
  );
}

export function deriveSecurityKeys(secret: string): SecurityKeys {
  if (secret.length < minimumSecretLength) {
    throw new Error("APP_SECRET deve ter pelo menos 32 caracteres.");
  }

  return {
    cpfHash: derive(secret, "cpf-hash"),
    cpfCipher: derive(secret, "cpf-cipher"),
    codeHmac: derive(secret, "verification-code"),
    loginThrottle: derive(secret, "login-throttle"),
  };
}

/** HMAC-SHA256 em hexadecimal. */
export function hmacHex(key: Buffer, value: string): string {
  return createHmac("sha256", key).update(value, "utf8").digest("hex");
}
