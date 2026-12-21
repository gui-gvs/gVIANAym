import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loginThrottles } from "@/db/schema";
import { AppError } from "@/shared/errors/app-error";
import { LOGIN_LOCK_MS, LOGIN_WINDOW_MS, LOGIN_MAX_FAILURES } from "@/modules/auth/rules";
import { login, signUp, verifyEmail } from "@/modules/auth/service";
import {
  codeSentTo,
  createTestContext,
  resetDatabase,
  validSignup,
  type TestContext,
} from "./helpers";

/**
 * Limite de tentativas de login (ADR-0013). Testa com banco real e relógio controlado.
 */

const PASSWORD = "senha-forte-123";
let ctx: TestContext;

beforeAll(() => {
  ctx = createTestContext();
});

afterAll(async () => {
  await ctx.db.$client.end();
});

beforeEach(async () => {
  await resetDatabase(ctx.db);
  ctx.mailer.messages.length = 0;
});

async function verifiedAccount(): Promise<string> {
  const input = validSignup();
  await signUp(ctx.deps, input);
  await verifyEmail(
    ctx.deps,
    { email: input.email, code: codeSentTo(ctx.mailer, input.email) },
    null,
  );
  return input.email;
}

async function attempt(identifier: string, password: string): Promise<unknown> {
  try {
    await login(ctx.deps, { identifier, password }, null);
    return null;
  } catch (error) {
    return error;
  }
}

function expectCode(error: unknown, code: string) {
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).code).toBe(code);
}

describe("limite de tentativas de login", () => {
  it("bloqueia após o máximo de falhas, mesmo com a senha correta depois", async () => {
    const email = await verifiedAccount();

    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) {
      expectCode(await attempt(email, "senha-errada"), "UNAUTHENTICATED");
    }

    expectCode(await attempt(email, PASSWORD), "RATE_LIMITED");
  });

  it("aplica o mesmo bloqueio a identificadores inexistentes (sem revelar cadastro)", async () => {
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) {
      expectCode(await attempt("ninguem@example.com", "senha-errada"), "UNAUTHENTICATED");
    }

    expectCode(await attempt("ninguem@example.com", "senha-errada"), "RATE_LIMITED");
  });

  it("libera a entrada depois do tempo de bloqueio", async () => {
    const email = await verifiedAccount();

    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) {
      await attempt(email, "senha-errada");
    }
    expectCode(await attempt(email, PASSWORD), "RATE_LIMITED");

    ctx.clock.advance(LOGIN_LOCK_MS + 1000);
    expect(await attempt(email, PASSWORD)).toBeNull();
  });

  it("não acumula falhas além da janela de tempo", async () => {
    const email = await verifiedAccount();

    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) {
      await attempt(email, "senha-errada");
    }
    ctx.clock.advance(LOGIN_WINDOW_MS + 1000);

    // Uma falha nova depois da janela recomeça a contagem: ainda não bloqueia.
    expectCode(await attempt(email, "senha-errada"), "UNAUTHENTICATED");
    expect(await attempt(email, PASSWORD)).toBeNull();
  });

  it("login bem-sucedido zera a contagem", async () => {
    const email = await verifiedAccount();

    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) {
      await attempt(email, "senha-errada");
    }
    expect(await attempt(email, PASSWORD)).toBeNull();

    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) {
      expectCode(await attempt(email, "senha-errada"), "UNAUTHENTICATED");
    }
    expect(await attempt(email, PASSWORD)).toBeNull();
  });

  it("não guarda o identificador em claro", async () => {
    const email = await verifiedAccount();
    await attempt(email, "senha-errada");

    const rows = await ctx.db.select().from(loginThrottles);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.keyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(rows)).not.toContain(email);
  });

  it("trata o identificador sem diferenciar maiúsculas e espaços", async () => {
    const email = await verifiedAccount();

    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) {
      await attempt(`  ${email.toUpperCase()} `, "senha-errada");
    }

    expectCode(await attempt(email, PASSWORD), "RATE_LIMITED");
  });
});
