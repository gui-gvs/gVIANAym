import { describe, expect, it } from "vitest";
import { AppError, internalErrorMessage, toErrorResponse } from "@/shared/errors/app-error";

describe("AppError", () => {
  it("deriva o status HTTP do código de erro", () => {
    expect(new AppError("UNAUTHENTICATED", "x").status).toBe(401);
    expect(new AppError("FORBIDDEN", "x").status).toBe(403);
    expect(new AppError("NOT_FOUND", "x").status).toBe(404);
    expect(new AppError("CONFLICT", "x").status).toBe(409);
    expect(new AppError("VALIDATION_ERROR", "x").status).toBe(400);
  });
});

describe("toErrorResponse", () => {
  it("devolve código, mensagem segura e campos para AppError", () => {
    const error = new AppError("VALIDATION_ERROR", "Dados inválidos.", {
      fields: [{ field: "email", message: "e-mail inválido" }],
    });

    const { status, body } = toErrorResponse(error);

    expect(status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Dados inválidos.",
        fields: [{ field: "email", message: "e-mail inválido" }],
      },
    });
  });

  it("omite a lista de campos quando não há campos", () => {
    const { body } = toErrorResponse(new AppError("FORBIDDEN", "Sem permissão."));

    expect(body.error).not.toHaveProperty("fields");
  });

  it("nunca expõe a mensagem nem a causa de erros inesperados", () => {
    const secret = "senha-do-banco-vazada";
    const { status, body } = toErrorResponse(new Error(secret, { cause: secret }));

    expect(status).toBe(500);
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).toBe(internalErrorMessage);
    expect(JSON.stringify(body)).not.toContain(secret);
  });
});
