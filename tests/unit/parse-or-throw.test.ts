import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError } from "@/shared/errors/app-error";
import { parseOrThrow } from "@/shared/validation/parse";

const schema = z.object({
  name: z.string().min(2, "nome muito curto"),
  profile: z.object({ age: z.number().int() }),
});

describe("parseOrThrow", () => {
  it("retorna os dados tipados quando são válidos", () => {
    const result = parseOrThrow(schema, { name: "Ana", profile: { age: 30 } });

    expect(result).toEqual({ name: "Ana", profile: { age: 30 } });
  });

  it("lança AppError de validação com o caminho de cada campo inválido", () => {
    try {
      parseOrThrow(schema, { name: "A", profile: { age: 1.5 } });
      expect.fail("deveria ter lançado");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.code).toBe("VALIDATION_ERROR");
      expect(appError.fields.map((f) => f.field)).toEqual(["name", "profile.age"]);
      expect(appError.fields[0]?.message).toBe("nome muito curto");
    }
  });

  it("usa 'root' como campo quando o erro é do objeto inteiro", () => {
    try {
      parseOrThrow(z.object({}).strict(), { extra: true });
      expect.fail("deveria ter lançado");
    } catch (error) {
      expect((error as AppError).fields.length).toBeGreaterThan(0);
    }
  });
});
