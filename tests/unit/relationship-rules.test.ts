import { describe, expect, it } from "vitest";
import {
  CONNECTION_CODE_TTL_MS,
  formatConnectionCode,
  generateConnectionCode,
  normalizeConnectionCode,
} from "@/modules/relationships/rules";

describe("código de conexão", () => {
  it("é gerado no formato XXXXX-XXXXX sem caracteres ambíguos", () => {
    for (let i = 0; i < 50; i++) {
      const code = generateConnectionCode();
      expect(code).toMatch(
        /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/,
      );
    }
  });

  it("normaliza hífen, espaços e minúsculas", () => {
    expect(normalizeConnectionCode("abcde-fghjk")).toBe("ABCDEFGHJK");
    expect(normalizeConnectionCode("  abcde fghjk ")).toBe("ABCDEFGHJK");
  });

  it("recusa tamanho errado e caracteres fora do alfabeto", () => {
    expect(normalizeConnectionCode("ABCDE")).toBeUndefined();
    expect(normalizeConnectionCode("ABCDEFGHJKM")).toBeUndefined();
    expect(normalizeConnectionCode("0ABCD-EFGHJ")).toBeUndefined(); // zero não faz parte do alfabeto
    expect(normalizeConnectionCode("ABCDI-FGHJK")).toBeUndefined(); // I não faz parte do alfabeto
  });

  it("formata o código normalizado", () => {
    expect(formatConnectionCode("ABCDEFGHJK")).toBe("ABCDE-FGHJK");
  });

  it("vale 24 horas", () => {
    expect(CONNECTION_CODE_TTL_MS).toBe(86_400_000);
  });
});
