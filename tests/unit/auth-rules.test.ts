import { describe, expect, it } from "vitest";
import {
  ACCOUNT_RECOVERY_DAYS,
  CODE_VALIDITY_MS,
  RESEND_INTERVAL_MS,
  codeExpiresAt,
  deletionDeadline,
  isCodeExpired,
  readCookie,
  secondsUntilResend,
  sessionExpiresAt,
} from "@/modules/auth/rules";
import { sessionClearCookie, sessionSetCookie } from "@/modules/auth/cookies";

const now = new Date("2026-12-21T12:00:00.000Z");

describe("regras de código", () => {
  it("código vale dez minutos", () => {
    expect(codeExpiresAt(now).getTime() - now.getTime()).toBe(CODE_VALIDITY_MS);
    expect(CODE_VALIDITY_MS).toBe(10 * 60 * 1000);
  });

  it("código expira exatamente no instante de validade", () => {
    expect(isCodeExpired(now, now)).toBe(true);
    expect(isCodeExpired(new Date(now.getTime() + 1), now)).toBe(false);
  });

  it("reenvio só é permitido após sessenta segundos", () => {
    expect(secondsUntilResend(undefined, now)).toBe(0);
    expect(secondsUntilResend(now, now)).toBe(60);
    expect(secondsUntilResend(new Date(now.getTime() - RESEND_INTERVAL_MS), now)).toBe(0);
    expect(secondsUntilResend(new Date(now.getTime() - 20_000), now)).toBe(40);
  });
});

describe("regras de sessão e exclusão", () => {
  it("sessão expira após o número de dias configurado", () => {
    expect(sessionExpiresAt(now, 14).getTime() - now.getTime()).toBe(14 * 24 * 60 * 60 * 1000);
  });

  it("prazo de recuperação da exclusão é de sete dias", () => {
    expect(ACCOUNT_RECOVERY_DAYS).toBe(7);
    expect(deletionDeadline(now).getTime() - now.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
  });
});

describe("cookies", () => {
  it("lê um cookie pelo nome entre outros", () => {
    expect(readCookie("a=1; gvianaym_session=abc.def; b=2", "gvianaym_session")).toBe("abc.def");
  });

  it("devolve undefined quando o cookie não existe ou o cabeçalho é vazio", () => {
    expect(readCookie("a=1", "gvianaym_session")).toBeUndefined();
    expect(readCookie(null, "gvianaym_session")).toBeUndefined();
  });

  it("cookie de sessão é HttpOnly, SameSite=Lax e tem duração", () => {
    const header = sessionSetCookie("token", new Date(now.getTime() + 3600_000), now);

    expect(header).toContain("gvianaym_session=token");
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Lax");
    expect(header).toContain("Max-Age=3600");
    expect(header).toContain("Path=/");
  });

  it("limpeza do cookie zera a duração", () => {
    expect(sessionClearCookie()).toContain("Max-Age=0");
  });
});
