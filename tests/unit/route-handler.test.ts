import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/shared/errors/app-error";
import { describeFailure, withErrorHandling } from "@/shared/http/route-handler";
import { logger } from "@/shared/logging/logger";

describe("withErrorHandling", () => {
  it("repassa a resposta do handler quando não há erro", async () => {
    const handler = withErrorHandling(() => Response.json({ ok: true }));

    const response = await handler();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it("converte AppError em resposta JSON com o status correto", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const handler = withErrorHandling(() => {
      throw new AppError("NOT_FOUND", "Recurso não encontrado.");
    });

    const response = await handler();

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "NOT_FOUND", message: "Recurso não encontrado." },
    });
    expect(warn).toHaveBeenCalledWith({ event: "request.rejected", code: "NOT_FOUND" });
    warn.mockRestore();
  });

  it("transforma erro inesperado em 500 genérico e registra sem detalhes", async () => {
    const error = vi.spyOn(logger, "error").mockImplementation(() => {});
    const handler = withErrorHandling(() => {
      throw new Error("detalhe interno que não deve vazar");
    });

    const response = await handler();
    const text = await response.text();

    expect(response.status).toBe(500);
    expect(text).not.toContain("detalhe interno");
    expect(error).toHaveBeenCalledWith({
      event: "request.failed",
      code: "INTERNAL_ERROR",
      detail: "name=Error",
    });
    error.mockRestore();
  });
});

describe("diagnóstico de falhas (route handler)", () => {
  it("configuração ausente responde 503 e registra só os nomes das variáveis", async () => {
    const { EnvConfigError } = await import("@/shared/config/env");
    const error = vi.spyOn(logger, "error").mockImplementation(() => {});
    const handler = withErrorHandling(() => {
      throw new EnvConfigError(["DATABASE_URL", "APP_SECRET"]);
    });

    const response = await handler();

    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error).toHaveBeenCalledWith({
      event: "config.invalid",
      code: "SERVICE_UNAVAILABLE",
      detail: "DATABASE_URL,APP_SECRET",
    });
    error.mockRestore();
  });

  it("falha de banco registra o SQLSTATE, sem a mensagem de erro", async () => {
    const error = vi.spyOn(logger, "error").mockImplementation(() => {});
    const inner = Object.assign(new Error('relation "users" does not exist'), { code: "42P01" });
    const outer = Object.assign(new Error("Failed query: insert into users ..."), { cause: inner });
    const handler = withErrorHandling(() => {
      throw outer;
    });

    const response = await handler();

    expect(response.status).toBe(500);
    expect(error).toHaveBeenCalledWith({
      event: "request.failed",
      code: "INTERNAL_ERROR",
      detail: "code=42P01",
    });
    const logged = JSON.stringify(error.mock.calls);
    expect(logged).not.toContain("users");
    error.mockRestore();
  });

  it("falha sem código registra só o nome da classe de erro", () => {
    expect(describeFailure(new TypeError("segredo do usuário@example.com"))).toBe("name=TypeError");
  });
});
