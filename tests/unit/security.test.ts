import { describe, expect, it } from "vitest";
import { deriveSecurityKeys } from "@/shared/security/keys";
import {
  decryptCpf,
  digitsOnly,
  encryptCpf,
  hashCpf,
  isValidCpf,
  maskCpf,
} from "@/shared/security/cpf";
import {
  generateSessionToken,
  generateVerificationCode,
  hashSessionToken,
  hashVerificationCode,
  safeEqualHex,
} from "@/shared/security/tokens";
import { consumeDecoyVerification, hashPassword, verifyPassword } from "@/shared/security/password";

const keys = deriveSecurityKeys("a".repeat(32));

describe("chaves derivadas", () => {
  it("gera chaves distintas por finalidade", () => {
    expect(keys.cpfHash.equals(keys.cpfCipher)).toBe(false);
    expect(keys.cpfCipher.equals(keys.codeHmac)).toBe(false);
  });

  it("é determinística para o mesmo segredo", () => {
    expect(deriveSecurityKeys("a".repeat(32)).codeHmac.equals(keys.codeHmac)).toBe(true);
  });

  it("recusa segredo curto", () => {
    expect(() => deriveSecurityKeys("curto")).toThrow(/32 caracteres/);
  });
});

describe("CPF", () => {
  it("aceita CPF com dígitos verificadores corretos, com ou sem máscara", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
  });

  it("rejeita dígitos verificadores errados", () => {
    expect(isValidCpf("52998224726")).toBe(false);
  });

  it("rejeita sequências repetidas, mesmo com dígitos válidos matematicamente", () => {
    expect(isValidCpf("11111111111")).toBe(false);
    expect(isValidCpf("00000000000")).toBe(false);
  });

  it("rejeita tamanho errado", () => {
    expect(isValidCpf("1234")).toBe(false);
  });

  it("extrai apenas dígitos e mascara mostrando os dois últimos", () => {
    expect(digitsOnly("529.982.247-25")).toBe("52998224725");
    expect(maskCpf("52998224725")).toBe("***.***.***-25");
  });

  it("hash é determinístico e não contém o CPF", () => {
    const first = hashCpf(keys, "52998224725");
    expect(first).toBe(hashCpf(keys, "52998224725"));
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(first).not.toContain("52998224725");
  });

  it("cifra e decifra o CPF, com IV aleatório a cada cifragem", () => {
    const first = encryptCpf(keys, "52998224725");
    const second = encryptCpf(keys, "52998224725");

    expect(first).not.toBe(second);
    expect(first).not.toContain("52998224725");
    expect(decryptCpf(keys, first)).toBe("52998224725");
  });

  it("detecta adulteração do valor cifrado", () => {
    const [version, iv, tag] = encryptCpf(keys, "52998224725").split(":");
    const tampered = [version, iv, tag, Buffer.from("zzzz").toString("base64")].join(":");

    expect(() => decryptCpf(keys, tampered)).toThrow();
  });

  it("rejeita formato desconhecido", () => {
    expect(() => decryptCpf(keys, "v9:a:b:c")).toThrow(/Formato/);
  });
});

describe("tokens e códigos", () => {
  it("token de sessão tem 32 bytes em base64url e o hash é SHA-256", () => {
    const token = generateSessionToken();
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
    expect(hashSessionToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(token)).not.toBe(token);
  });

  it("código tem exatamente seis dígitos, incluindo zeros à esquerda", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(generateVerificationCode()).toMatch(/^\d{6}$/);
    }
  });

  it("hash do código depende da finalidade e do usuário", () => {
    const base = hashVerificationCode(keys, "email", "user-1", "123456");

    expect(hashVerificationCode(keys, "password_reset", "user-1", "123456")).not.toBe(base);
    expect(hashVerificationCode(keys, "email", "user-2", "123456")).not.toBe(base);
    expect(hashVerificationCode(keys, "email", "user-1", "654321")).not.toBe(base);
  });

  it("comparação em tempo constante distingue hashes e tamanhos diferentes", () => {
    expect(safeEqualHex("ab12", "ab12")).toBe(true);
    expect(safeEqualHex("ab12", "ab13")).toBe(false);
    expect(safeEqualHex("ab12", "ab1234")).toBe(false);
  });
});

describe("senhas", () => {
  it("gera hash argon2id que verifica a senha correta e rejeita a errada", async () => {
    const hash = await hashPassword("senha-forte-123");

    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "senha-forte-123")).toBe(true);
    expect(await verifyPassword(hash, "senha-errada")).toBe(false);
  });

  it("hash inválido nunca verifica como correto", async () => {
    expect(await verifyPassword("nao-e-um-hash", "qualquer")).toBe(false);
  });

  it("verificação de consumo de tempo executa sem erro para conta inexistente", async () => {
    await expect(consumeDecoyVerification("qualquer-senha")).resolves.toBeUndefined();
  });
});
