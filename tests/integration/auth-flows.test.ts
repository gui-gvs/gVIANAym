import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { sessions, verificationCodes, users } from "@/db/schema";
import { AppError } from "@/shared/errors/app-error";
import { resolveActor } from "@/modules/auth/session";
import { hashSessionToken } from "@/shared/security/tokens";
import {
  confirmPasswordReset,
  listSessions,
  login,
  logout,
  requestPasswordReset,
  resendVerification,
  revokeOtherSessions,
  revokeSession,
  signUp,
  verifyEmail,
} from "@/modules/auth/service";
import { MAX_CODE_ATTEMPTS, RESEND_INTERVAL_MS, CODE_VALIDITY_MS } from "@/modules/auth/rules";
import {
  codeSentTo,
  createTestContext,
  resetDatabase,
  validSignup,
  type TestContext,
} from "./helpers";
import type { Database } from "@/db/client";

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

/** Cadastra e confirma uma conta, devolvendo o token da sessão aberta na confirmação. */
async function registerAndVerify(overrides: Parameters<typeof validSignup>[0] = {}) {
  const input = validSignup(overrides);
  await signUp(ctx.deps, input);
  const code = codeSentTo(ctx.mailer, input.email);
  const session = await verifyEmail(ctx.deps, { email: input.email, code }, "vitest-agent");
  return { input, session };
}

async function codeRow(db: Database, email: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  const [row] = await db
    .select()
    .from(verificationCodes)
    .where(eq(verificationCodes.userId, user!.id))
    .orderBy(verificationCodes.createdAt);
  return { user: user!, row: row! };
}

describe("cadastro", () => {
  it("cria conta sem e-mail verificado, com papel de cliente e envia código de 6 dígitos", async () => {
    const input = validSignup();
    await signUp(ctx.deps, input);

    const [user] = await ctx.db.select().from(users).where(eq(users.email, input.email));
    expect(user?.emailVerifiedAt).toBeNull();
    expect(user?.status).toBe("active");
    expect(codeSentTo(ctx.mailer, input.email)).toMatch(/^\d{6}$/);
  });

  it("não guarda CPF em claro: a linha contém só HMAC e cifra", async () => {
    const input = validSignup();
    await signUp(ctx.deps, input);

    const [user] = await ctx.db.select().from(users).where(eq(users.email, input.email));
    expect(JSON.stringify(user)).not.toContain("52998224725");
    expect(user?.cpfEncrypted.startsWith("v1:")).toBe(true);
    expect(user?.cpfHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("não guarda a senha em claro", async () => {
    const input = validSignup();
    await signUp(ctx.deps, input);

    const [user] = await ctx.db.select().from(users).where(eq(users.email, input.email));
    expect(user?.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(user?.passwordHash).not.toContain(input.password);
  });

  it("informa conflito por campo quando e-mail, username ou CPF já existem", async () => {
    await registerAndVerify();

    const error = await signUp(ctx.deps, validSignup({ username: "outra.pessoa" })).catch((e) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe("CONFLICT");
    expect(error.fields.map((f: { field: string }) => f.field)).toEqual(["email", "cpf"]);

    const usernameError = await signUp(
      ctx.deps,
      validSignup({ email: "outra@example.com", cpf: "111.444.777-35" }),
    ).catch((e) => e);
    expect(usernameError.fields).toEqual([
      { field: "username", message: "Este usuário já está em uso." },
    ]);
  });

  it("não cria conta quando o envio de e-mail falha (transação desfeita)", async () => {
    const failing = {
      ...ctx.deps,
      mailer: {
        send: async () => {
          throw new AppError("SERVICE_UNAVAILABLE", "sem envio");
        },
      },
    };

    await expect(signUp(failing, validSignup())).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });

    const rows = await ctx.db.select().from(users);
    expect(rows).toHaveLength(0);
  });
});

describe("confirmação de e-mail", () => {
  it("com código correto, verifica o e-mail e abre sessão", async () => {
    const { input, session } = await registerAndVerify();

    const [user] = await ctx.db.select().from(users).where(eq(users.email, input.email));
    expect(user?.emailVerifiedAt).not.toBeNull();
    expect(session.token.length).toBeGreaterThan(30);
  });

  it("guarda o token apenas como hash", async () => {
    const { session } = await registerAndVerify();

    const rows = await ctx.db.select().from(sessions);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash).toBe(hashSessionToken(session.token));
    expect(JSON.stringify(rows)).not.toContain(session.token);
  });

  it("código errado conta tentativas e, no quinto erro, bloqueia mesmo o código certo", async () => {
    const input = validSignup();
    await signUp(ctx.deps, input);
    const right = codeSentTo(ctx.mailer, input.email);
    const wrong = right === "000000" ? "111111" : "000000";

    for (let i = 0; i < MAX_CODE_ATTEMPTS - 1; i += 1) {
      await expect(
        verifyEmail(ctx.deps, { email: input.email, code: wrong }, null),
      ).rejects.toMatchObject({
        code: "CODE_INVALID",
      });
    }

    await expect(
      verifyEmail(ctx.deps, { email: input.email, code: wrong }, null),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });

    await expect(
      verifyEmail(ctx.deps, { email: input.email, code: right }, null),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });

    const { row } = await codeRow(ctx.db, input.email);
    expect(row.attempts).toBe(MAX_CODE_ATTEMPTS);
  });

  it("código expirado é recusado com mensagem específica", async () => {
    const input = validSignup();
    await signUp(ctx.deps, input);
    const code = codeSentTo(ctx.mailer, input.email);

    ctx.clock.advance(CODE_VALIDITY_MS + 1000);

    await expect(verifyEmail(ctx.deps, { email: input.email, code }, null)).rejects.toMatchObject({
      code: "CODE_INVALID",
      message: "Este código expirou. Solicite um novo código.",
    });
  });

  it("sem código em aberto, qualquer código é recusado", async () => {
    const { input } = await registerAndVerify();
    await expect(
      verifyEmail(ctx.deps, { email: input.email, code: "123456" }, null),
    ).rejects.toMatchObject({ code: "CODE_INVALID" });
  });

  it("reenvio respeita o intervalo de sessenta segundos", async () => {
    const input = validSignup();
    await signUp(ctx.deps, input);

    await expect(resendVerification(ctx.deps, { email: input.email })).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });

    ctx.clock.advance(RESEND_INTERVAL_MS);
    await resendVerification(ctx.deps, { email: input.email });

    expect(ctx.mailer.messages.filter((m) => m.to === input.email)).toHaveLength(2);
  });

  it("após reenvio, só o código mais recente vale", async () => {
    const input = validSignup();
    await signUp(ctx.deps, input);
    const first = codeSentTo(ctx.mailer, input.email);

    ctx.clock.advance(RESEND_INTERVAL_MS);
    await resendVerification(ctx.deps, { email: input.email });
    const second = codeSentTo(ctx.mailer, input.email);

    if (first !== second) {
      await expect(
        verifyEmail(ctx.deps, { email: input.email, code: first }, null),
      ).rejects.toMatchObject({
        code: "CODE_INVALID",
      });
    }
    await expect(
      verifyEmail(ctx.deps, { email: input.email, code: second }, null),
    ).resolves.toBeDefined();
  });

  it("reenvio para conta inexistente não revela nada e não envia e-mail", async () => {
    await expect(
      resendVerification(ctx.deps, { email: "ninguem@example.com" }),
    ).resolves.toBeUndefined();
    expect(ctx.mailer.messages).toHaveLength(0);
  });
});

describe("login", () => {
  it("aceita e-mail ou username, sem distinguir maiúsculas", async () => {
    const { input } = await registerAndVerify();

    await expect(
      login(ctx.deps, { identifier: input.email.toUpperCase(), password: input.password }, null),
    ).resolves.toBeDefined();
    await expect(
      login(ctx.deps, { identifier: "ANA.SOUZA", password: input.password }, null),
    ).resolves.toBeDefined();
  });

  it("senha errada e usuário inexistente têm a mesma mensagem", async () => {
    const { input } = await registerAndVerify();

    const wrongPassword = await login(
      ctx.deps,
      { identifier: input.email, password: "errada-123" },
      null,
    ).catch((e) => e);
    const unknown = await login(
      ctx.deps,
      { identifier: "ninguem", password: "errada-123" },
      null,
    ).catch((e) => e);

    expect(wrongPassword.code).toBe("UNAUTHENTICATED");
    expect(unknown.code).toBe("UNAUTHENTICATED");
    expect(wrongPassword.message).toBe(unknown.message);
  });

  it("conta sem e-mail verificado não entra, mesmo com a senha certa", async () => {
    const input = validSignup();
    await signUp(ctx.deps, input);

    await expect(
      login(ctx.deps, { identifier: input.email, password: input.password }, null),
    ).rejects.toMatchObject({
      code: "EMAIL_NOT_VERIFIED",
    });
  });

  it("sessão expirada deixa de autenticar", async () => {
    const { session } = await registerAndVerify();

    ctx.clock.advance(15 * 24 * 60 * 60 * 1000);

    expect(await resolveActor(ctx.deps, session.token)).toEqual({ kind: "anonymous" });
  });
});

describe("sessões", () => {
  it("resolve o ator a partir do token e rejeita token inventado", async () => {
    const { session, input } = await registerAndVerify();
    const actor = await resolveActor(ctx.deps, session.token);

    expect(actor.kind).toBe("user");
    expect(await resolveActor(ctx.deps, "token-inventado")).toEqual({ kind: "anonymous" });
    expect(input.email).toBeTruthy();
  });

  it("logout revoga a sessão atual", async () => {
    const { session } = await registerAndVerify();
    const actor = await resolveActor(ctx.deps, session.token);

    await logout(ctx.deps, actor);

    expect(await resolveActor(ctx.deps, session.token)).toEqual({ kind: "anonymous" });
  });

  it("lista só as sessões ativas, marcando a atual", async () => {
    const { session, input } = await registerAndVerify();
    const other = await login(
      ctx.deps,
      { identifier: input.email, password: input.password },
      "outro-navegador",
    );
    const actor = await resolveActor(ctx.deps, session.token);

    const listed = await listSessions(ctx.deps, actor);

    expect(listed.sessions).toHaveLength(2);
    expect(listed.sessions.find((s) => s.current)).toBeDefined();
    expect(JSON.stringify(listed)).not.toContain(other.token);
  });

  it("revoga outras sessões e mantém a atual", async () => {
    const { session, input } = await registerAndVerify();
    const other = await login(
      ctx.deps,
      { identifier: input.email, password: input.password },
      null,
    );
    const actor = await resolveActor(ctx.deps, session.token);

    const revoked = await revokeOtherSessions(ctx.deps, actor);

    expect(revoked).toBe(1);
    expect(await resolveActor(ctx.deps, session.token)).toMatchObject({ kind: "user" });
    expect(await resolveActor(ctx.deps, other.token)).toEqual({ kind: "anonymous" });
  });

  it("revogar sessão de outro usuário responde como inexistente", async () => {
    const first = await registerAndVerify({
      email: "um@example.com",
      username: "um.user",
      cpf: "111.444.777-35",
    });
    const second = await registerAndVerify({
      email: "dois@example.com",
      username: "dois.user",
      cpf: "529.982.247-25",
    });

    const actorFirst = await resolveActor(ctx.deps, first.session.token);
    const sessionOfSecond = await resolveActor(ctx.deps, second.session.token);
    if (sessionOfSecond.kind !== "user" || !sessionOfSecond.sessionId)
      throw new Error("sessão esperada");

    await expect(
      revokeSession(ctx.deps, actorFirst, sessionOfSecond.sessionId),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await resolveActor(ctx.deps, second.session.token)).toMatchObject({ kind: "user" });
  });
});

describe("recuperação de senha", () => {
  it("troca a senha com código e encerra todas as sessões", async () => {
    const { session, input } = await registerAndVerify();
    await requestPasswordReset(ctx.deps, { email: input.email });
    const code = codeSentTo(ctx.mailer, input.email);

    await confirmPasswordReset(ctx.deps, {
      email: input.email,
      code,
      newPassword: "nova-senha-456",
    });

    expect(await resolveActor(ctx.deps, session.token)).toEqual({ kind: "anonymous" });
    await expect(
      login(ctx.deps, { identifier: input.email, password: input.password }, null),
    ).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    await expect(
      login(ctx.deps, { identifier: input.email, password: "nova-senha-456" }, null),
    ).resolves.toBeDefined();
  });

  it("pedido para conta inexistente responde igual e não envia nada", async () => {
    await expect(
      requestPasswordReset(ctx.deps, { email: "ninguem@example.com" }),
    ).resolves.toBeUndefined();
    expect(ctx.mailer.messages).toHaveLength(0);
  });

  it("código de recuperação não confirma e-mail (finalidade separada)", async () => {
    const { input } = await registerAndVerify();
    await requestPasswordReset(ctx.deps, { email: input.email });
    const code = codeSentTo(ctx.mailer, input.email);

    await expect(verifyEmail(ctx.deps, { email: input.email, code }, null)).rejects.toMatchObject({
      code: "CODE_INVALID",
    });
  });

  it("pedido repetido dentro do intervalo não envia outro código", async () => {
    const { input } = await registerAndVerify();
    await requestPasswordReset(ctx.deps, { email: input.email });
    await requestPasswordReset(ctx.deps, { email: input.email });

    expect(ctx.mailer.messages.filter((m) => m.to === input.email)).toHaveLength(2);
  });

  it("conta ainda não verificada não recebe código de recuperação", async () => {
    const input = validSignup();
    await signUp(ctx.deps, input);
    ctx.mailer.messages.length = 0;

    await requestPasswordReset(ctx.deps, { email: input.email });
    expect(ctx.mailer.messages).toHaveLength(0);
  });
});

describe("sanidade do relógio de teste", () => {
  it("usa o relógio injetado para registrar a validade do código", async () => {
    const input = validSignup();
    await signUp(ctx.deps, input);
    const { row } = await codeRow(ctx.db, input.email);

    expect(row.expiresAt.getTime() - ctx.clock.now().getTime()).toBe(CODE_VALIDITY_MS);
  });
});
