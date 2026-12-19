import { describe, expect, it } from "vitest";
import { getServerEnv } from "@/shared/config/env";

describe("getServerEnv", () => {
  it("aceita uma URL PostgreSQL válida e usa development como padrão", () => {
    const env = getServerEnv({ DATABASE_URL: "postgres://user:pass@localhost:5432/db" });

    expect(env.DATABASE_URL).toBe("postgres://user:pass@localhost:5432/db");
    expect(env.NODE_ENV).toBe("development");
  });

  it("aceita o esquema postgresql://", () => {
    expect(() => getServerEnv({ DATABASE_URL: "postgresql://u:p@h/db" })).not.toThrow();
  });

  it("falha citando apenas o nome da variável ausente, sem expor valores", () => {
    expect(() => getServerEnv({})).toThrowError(/DATABASE_URL/);
  });

  it("rejeita URL que não é PostgreSQL sem repetir o valor informado", () => {
    let message = "";
    try {
      getServerEnv({ DATABASE_URL: "mysql://segredo-123@host/db" });
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain("DATABASE_URL");
    expect(message).not.toContain("segredo-123");
  });
});
