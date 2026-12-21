import { describe, expect, it } from "vitest";
import { EnvConfigError, getServerEnv, resolveMailTransport } from "@/shared/config/env";

const secret = "x".repeat(32);
const base = { DATABASE_URL: "postgres://user:pass@localhost:5432/db", APP_SECRET: secret };

describe("getServerEnv", () => {
  it("aceita a configuração mínima e aplica os padrões", () => {
    const env = getServerEnv(base);

    expect(env.NODE_ENV).toBe("development");
    expect(env.SESSION_TTL_DAYS).toBe(14);
  });

  it("aceita o esquema postgresql://", () => {
    expect(() => getServerEnv({ ...base, DATABASE_URL: "postgresql://u:p@h/db" })).not.toThrow();
  });

  it("falha citando apenas o nome da variável ausente, sem expor valores", () => {
    expect(() => getServerEnv({ APP_SECRET: secret })).toThrowError(/DATABASE_URL/);
  });

  it("rejeita APP_SECRET curto, sem repetir o valor", () => {
    let message = "";
    try {
      getServerEnv({ ...base, APP_SECRET: "curto-demais-segredo" });
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain("APP_SECRET");
    expect(message).not.toContain("curto-demais-segredo");
  });

  it("rejeita URL que não é PostgreSQL sem repetir o valor informado", () => {
    let message = "";
    try {
      getServerEnv({ ...base, DATABASE_URL: "mysql://segredo-123@host/db" });
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain("DATABASE_URL");
    expect(message).not.toContain("segredo-123");
  });

  it("exige MAIL_FROM quando há SMTP", () => {
    expect(() => getServerEnv({ ...base, SMTP_URL: "smtp://h:587" })).toThrow(/MAIL_FROM/);
    expect(() =>
      getServerEnv({ ...base, SMTP_URL: "smtp://h:587", MAIL_FROM: "app@example.com" }),
    ).not.toThrow();
  });

  it("recusa caixa de saída de e-mail em produção", () => {
    expect(() =>
      getServerEnv({
        ...base,
        NODE_ENV: "production",
        MAIL_TRANSPORT: "outbox",
        MAIL_OUTBOX_DIR: "/tmp/x",
      }),
    ).toThrow(/MAIL_TRANSPORT/);
  });

  it("exige diretório da caixa de saída quando ela está ativa", () => {
    expect(() => getServerEnv({ ...base, MAIL_TRANSPORT: "outbox" })).toThrow(/MAIL_OUTBOX_DIR/);
  });

  it("limita a duração da sessão", () => {
    expect(() => getServerEnv({ ...base, SESSION_TTL_DAYS: "0" })).toThrow(/SESSION_TTL_DAYS/);
    expect(getServerEnv({ ...base, SESSION_TTL_DAYS: "30" }).SESSION_TTL_DAYS).toBe(30);
  });
});

describe("transporte de e-mail por padrão (ADR-0014)", () => {
  const base = { DATABASE_URL: "postgres://u:p@h/db", APP_SECRET: "x".repeat(32) };

  it("usa demo fora de produção quando nada é configurado", () => {
    expect(resolveMailTransport(getServerEnv(base))).toBe("demo");
  });

  it("usa unavailable em produção quando nada é configurado", () => {
    expect(resolveMailTransport(getServerEnv({ ...base, NODE_ENV: "production" }))).toBe(
      "unavailable",
    );
  });

  it("recusa demo em produção, porque os códigos ficariam visíveis", () => {
    expect(() => getServerEnv({ ...base, NODE_ENV: "production", MAIL_TRANSPORT: "demo" })).toThrow(
      /MAIL_TRANSPORT/,
    );
  });

  it("erro de configuração informa só os nomes das variáveis", () => {
    try {
      getServerEnv({});
      throw new Error("deveria falhar");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvConfigError);
      expect((error as EnvConfigError).invalidVariables).toEqual(
        expect.arrayContaining(["DATABASE_URL", "APP_SECRET"]),
      );
      expect((error as Error).message).not.toContain("x".repeat(8));
    }
  });
});
