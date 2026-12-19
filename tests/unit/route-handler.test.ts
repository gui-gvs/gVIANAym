import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/shared/errors/app-error";
import { withErrorHandling } from "@/shared/http/route-handler";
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
    expect(error).toHaveBeenCalledWith({ event: "request.failed", code: "INTERNAL_ERROR" });
    error.mockRestore();
  });
});
