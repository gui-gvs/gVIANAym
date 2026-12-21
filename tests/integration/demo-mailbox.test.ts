import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { count } from "drizzle-orm";
import { demoMailbox } from "@/db/schema";
import { DemoMailer } from "@/shared/email/demo-mailer";
import { AppError } from "@/shared/errors/app-error";
import { listDemoMessages } from "@/modules/auth/demo-mailbox";
import { login, signUp, verifyEmail } from "@/modules/auth/service";
import { createTestContext, resetDatabase, validSignup, type TestContext } from "./helpers";
import type { AppDeps } from "@/shared/deps";

/**
 * Caixa de entrada simulada (ADR-0014) com PostgreSQL real: o código gravado no
 * envio precisa ser lido pela caixa e servir para confirmar a conta.
 */

let ctx: TestContext;
let demoDeps: AppDeps;

beforeAll(() => {
  ctx = createTestContext();
  demoDeps = { ...ctx.deps, mailer: new DemoMailer(ctx.db), demoMailbox: true };
});

afterAll(async () => {
  await ctx.db.$client.end();
});

beforeEach(async () => {
  await resetDatabase(ctx.db);
});

/** Código do último e-mail gravado na caixa para o endereço, como a interface faria. */
async function codeFromInbox(email: string): Promise<string> {
  const { messages } = await listDemoMessages(demoDeps, email);
  const code = messages[0]?.body.match(/\n\n(\d{6})\n/)?.[1];
  if (!code) throw new Error("código não encontrado na caixa");
  return code;
}

describe("caixa de entrada simulada com PostgreSQL", () => {
  it("guarda no banco a mensagem de confirmação do cadastro", async () => {
    const input = validSignup();
    await signUp(demoDeps, input);

    const [row] = await ctx.db.select({ total: count() }).from(demoMailbox);
    expect(row!.total).toBe(1);

    const { messages } = await listDemoMessages(demoDeps, input.email);
    expect(messages).toHaveLength(1);
    expect(messages[0]!.subject).toContain("Confirme seu e-mail");
    expect(messages[0]!.body).toMatch(/\n\n\d{6}\n\n/);
  });

  it("o código da caixa confirma o e-mail e permite entrar", async () => {
    const input = validSignup();
    await signUp(demoDeps, input);
    const code = await codeFromInbox(input.email);

    await verifyEmail(demoDeps, { email: input.email, code }, "vitest-agent");
    const session = await login(
      demoDeps,
      { identifier: input.email, password: input.password },
      null,
    );

    expect(session.token.length).toBeGreaterThan(20);
  });

  it("não mistura mensagens de endereços diferentes", async () => {
    await signUp(demoDeps, validSignup());

    const other = await listDemoMessages(demoDeps, "outra.pessoa@example.com");
    expect(other.messages).toHaveLength(0);
  });

  it("fica indisponível fora do modo demo, como se a rota não existisse", async () => {
    await signUp(demoDeps, validSignup());

    await expect(
      listDemoMessages({ ...demoDeps, demoMailbox: false }, validSignup().email),
    ).rejects.toMatchObject({ code: "NOT_FOUND" } satisfies Partial<AppError>);
  });
});
