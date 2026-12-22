import { randomInt } from "node:crypto";

/**
 * Regras de vínculos (REQUISITOS §6 e §7). Constantes e funções puras, sem banco.
 */

/** Código de conexão válido por 24 horas (REQUISITOS §6.1). */
export const CONNECTION_CODE_TTL_MS = 24 * 60 * 60 * 1000;

/** Um aluno pode ter no máximo dois personais ativos (REQUISITOS §6.1). */
export const MAX_ACTIVE_TRAINERS_PER_STUDENT = 2;

/**
 * Alfabeto sem caracteres ambíguos (0/O, 1/I/L), para leitura e digitação.
 * 10 caracteres dão 50 bits de entropia; o limite de tentativas de resgate
 * (ver service.ts) impede a enumeração.
 */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 10;

/** Gera um código de conexão, exibido como XXXXX-XXXXX. */
export function generateConnectionCode(): string {
  let raw = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    raw += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}

/**
 * Normaliza a entrada do aluno: maiúsculas, sem espaços nem hífens. Devolve
 * `undefined` se o formato não corresponder ao alfabeto e ao tamanho.
 */
export function normalizeConnectionCode(input: string): string | undefined {
  const value = input.replace(/[\s-]/g, "").toUpperCase();
  if (value.length !== CODE_LENGTH) return undefined;
  for (const char of value) {
    if (!CODE_ALPHABET.includes(char)) return undefined;
  }
  return value;
}

/** Forma exibida de um código normalizado (XXXXX-XXXXX). */
export function formatConnectionCode(normalized: string): string {
  return `${normalized.slice(0, 5)}-${normalized.slice(5)}`;
}
