import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { hmacHex, type SecurityKeys } from "@/shared/security/keys";

/**
 * CPF: validação de dígitos verificadores, hash para unicidade e cifragem
 * para uso do titular (ADR-0012). O CPF em claro nunca é gravado nem registrado.
 */

/** Remove tudo que não for dígito. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/** Valida os dois dígitos verificadores. Rejeita sequências repetidas. */
export function isValidCpf(input: string): boolean {
  const digits = digitsOnly(input);

  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    return false;
  }

  for (const length of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < length; i += 1) {
      sum += Number(digits[i]) * (length + 1 - i);
    }
    const remainder = (sum * 10) % 11;
    const checkDigit = remainder === 10 ? 0 : remainder;

    if (checkDigit !== Number(digits[length])) {
      return false;
    }
  }

  return true;
}

/** Exibição mascarada: mostra somente os dois últimos dígitos. */
export function maskCpf(digits: string): string {
  return `***.***.***-${digits.slice(-2)}`;
}

/** HMAC do CPF (onze dígitos), para índice único. */
export function hashCpf(keys: SecurityKeys, digits: string): string {
  return hmacHex(keys.cpfHash, digits);
}

/** Cifra o CPF com AES-256-GCM. Formato: v1:iv:tag:ciphertext (base64). */
export function encryptCpf(keys: SecurityKeys, digits: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keys.cpfCipher, iv);
  const ciphertext = Buffer.concat([cipher.update(digits, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return ["v1", iv.toString("base64"), tag.toString("base64"), ciphertext.toString("base64")].join(
    ":",
  );
}

/** Decifra um valor produzido por encryptCpf. Falha se o conteúdo tiver sido alterado. */
export function decryptCpf(keys: SecurityKeys, payload: string): string {
  const [version, ivB64, tagB64, dataB64] = payload.split(":");

  if (version !== "v1" || !ivB64 || !tagB64 || !dataB64) {
    throw new Error("Formato de CPF cifrado inválido.");
  }

  const decipher = createDecipheriv("aes-256-gcm", keys.cpfCipher, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));

  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
