import { describe, expect, it } from "vitest";
import { requireAuthenticated } from "@/authorization/actor";
import { AppError } from "@/shared/errors/app-error";

describe("requireAuthenticated", () => {
  it("aceita um ator autenticado e devolve o próprio ator", () => {
    const actor = { kind: "user" as const, userId: "user-1" };

    expect(requireAuthenticated(actor)).toEqual(actor);
  });

  it("bloqueia ator anônimo com UNAUTHENTICATED", () => {
    expect(() => requireAuthenticated({ kind: "anonymous" })).toThrow(AppError);

    try {
      requireAuthenticated({ kind: "anonymous" });
    } catch (error) {
      expect((error as AppError).code).toBe("UNAUTHENTICATED");
      expect((error as AppError).status).toBe(401);
    }
  });
});
