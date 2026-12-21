import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { AppError } from "@/shared/errors/app-error";
import { profileUpdateSchema } from "@/shared/contracts/account";
import { resolveActor } from "@/modules/auth/session";
import { login, signUp, verifyEmail } from "@/modules/auth/service";
import { RESEND_INTERVAL_MS, ACCOUNT_RECOVERY_DAYS } from "@/modules/auth/rules";
import {
  cancelAccountDeletion,
  changePassword,
  confirmEmailChange,
  getAccount,
  requestAccountDeletion,
  requestEmailChange,
  updateAccountProfile,
} from "@/modules/users/service";
import {
  codeSentTo,
  createTestContext,
  resetDatabase,
  validSignup,
  type TestContext,
} from "./helpers";
import type { Actor } from "@/authorization/actor";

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

/** Cria uma conta verificada e devolve o ator autenticado dela. */
async function accountFixture(overrides: Parameters<typeof validSignup>[0] = {}) {
  const input = validSignup(overrides);
  await signUp(ctx.deps, input);
  const code = codeSentTo(ctx.mailer, input.email);
  const session = await verifyEmail(ctx.deps, { email: input.email, code }, null);
  const actor = await resolveActor(ctx.deps, session.token);
  return { input, actor, token: session.token };
}

describe("visualização da conta", () => {
  it("mostra o CPF apenas mascarado, com os dois últimos dígitos", async () => {
    const { actor } = await accountFixture();

    const account = await getAccount(ctx.deps, actor);

    expect(account.cpfMasked).toBe("***.***.***-25");
    expect(JSON.stringify(account)).not.toContain("52998224");
  });

  it("não expõe hash de senha, hash de CPF ou CPF cifrado", async () => {
    const { actor } = await accountFixture();

    const serialized = JSON.stringify(await getAccount(ctx.deps, actor));

    expect(serialized).not.toMatch(/argon2|cpf_|cpfHash|cpfEncrypted|v1:/);
  });

  it("ator anônimo não acessa a conta", async () => {
    const anonymous: Actor = { kind: "anonymous" };
    await expect(getAccount(ctx.deps, anonymous)).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });
});

describe("isolamento entre usuários", () => {
  it("atualização de perfil altera apenas a conta do ator", async () => {
    const alice = await accountFixture({
      email: "alice@example.com",
      username: "alice",
      cpf: "111.444.777-35",
    });
    const bob = await accountFixture({
      email: "bob@example.com",
      username: "bob",
      cpf: "529.982.247-25",
    });

    await updateAccountProfile(ctx.deps, alice.actor, { fullName: "Alice Nova" });

    const bobAccount = await getAccount(ctx.deps, bob.actor);
    expect(bobAccount.fullName).toBe("Ana Souza");
  });

  it("troca de senha não afeta a senha de outro usuário", async () => {
    const alice = await accountFixture({
      email: "alice@example.com",
      username: "alice",
      cpf: "111.444.777-35",
    });
    const bob = await accountFixture({
      email: "bob@example.com",
      username: "bob",
      cpf: "529.982.247-25",
    });

    await changePassword(ctx.deps, alice.actor, {
      currentPassword: alice.input.password,
      newPassword: "outra-senha-999",
    });

    await expect(
      login(ctx.deps, { identifier: bob.input.email, password: bob.input.password }, null),
    ).resolves.toBeDefined();
  });
});

describe("perfil", () => {
  it("rejeita CPF e data de nascimento na atualização (não são editáveis)", () => {
    expect(() => profileUpdateSchema.parse({ cpf: "52998224725" })).toThrow();
    expect(() => profileUpdateSchema.parse({ birthDate: "1980-01-01" })).toThrow();
  });

  it("altera nome, username e preferências", async () => {
    const { actor } = await accountFixture();

    const account = await updateAccountProfile(ctx.deps, actor, {
      fullName: "Ana Maria Souza",
      username: "ana.maria",
      notificationsEnabled: false,
      accessibility: { largeText: true },
    });

    expect(account).toMatchObject({
      fullName: "Ana Maria Souza",
      username: "ana.maria",
      notificationsEnabled: false,
      accessibility: { largeText: true },
    });
  });

  it("não permite username já usado por outra conta", async () => {
    await accountFixture({ email: "bob@example.com", username: "bob", cpf: "111.444.777-35" });
    const { actor } = await accountFixture();

    await expect(updateAccountProfile(ctx.deps, actor, { username: "bob" })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("aceita manter o próprio username sem conflito", async () => {
    const { actor } = await accountFixture();
    await expect(
      updateAccountProfile(ctx.deps, actor, { username: "ana.souza" }),
    ).resolves.toBeDefined();
  });
});

describe("troca de senha", () => {
  it("exige a senha atual", async () => {
    const { actor } = await accountFixture();

    await expect(
      changePassword(ctx.deps, actor, {
        currentPassword: "errada-123",
        newPassword: "nova-senha-456",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", fields: [{ field: "password" }] });
  });

  it("rejeita nova senha igual à atual", async () => {
    const { actor, input } = await accountFixture();

    await expect(
      changePassword(ctx.deps, actor, {
        currentPassword: input.password,
        newPassword: input.password,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("encerra as outras sessões e mantém a atual", async () => {
    const { actor, input, token } = await accountFixture();
    const other = await login(
      ctx.deps,
      { identifier: input.email, password: input.password },
      null,
    );

    const result = await changePassword(ctx.deps, actor, {
      currentPassword: input.password,
      newPassword: "nova-senha-456",
    });

    expect(result.revokedSessions).toBe(1);
    expect(await resolveActor(ctx.deps, token)).toMatchObject({ kind: "user" });
    expect(await resolveActor(ctx.deps, other.token)).toEqual({ kind: "anonymous" });
  });
});

describe("troca de e-mail", () => {
  it("exige a senha atual e envia código ao novo endereço", async () => {
    const { actor, input } = await accountFixture();

    await expect(
      requestEmailChange(ctx.deps, actor, { password: "errada-123", newEmail: "novo@example.com" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    await requestEmailChange(ctx.deps, actor, {
      password: input.password,
      newEmail: "novo@example.com",
    });
    expect(ctx.mailer.messages.at(-1)?.to).toBe("novo@example.com");
  });

  it("só troca o e-mail após o código do novo endereço", async () => {
    const { actor, input } = await accountFixture();
    await requestEmailChange(ctx.deps, actor, {
      password: input.password,
      newEmail: "novo@example.com",
    });
    const code = codeSentTo(ctx.mailer, "novo@example.com");

    const account = await confirmEmailChange(ctx.deps, actor, { code });

    expect(account.email).toBe("novo@example.com");
    expect(account.emailVerified).toBe(true);
  });

  it("não permite e-mail já usado por outra conta", async () => {
    await accountFixture({ email: "bob@example.com", username: "bob", cpf: "111.444.777-35" });
    const { actor, input } = await accountFixture();

    await expect(
      requestEmailChange(ctx.deps, actor, {
        password: input.password,
        newEmail: "bob@example.com",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT", fields: [{ field: "newEmail" }] });
  });

  it("código incorreto na confirmação é recusado", async () => {
    const { actor, input } = await accountFixture();
    await requestEmailChange(ctx.deps, actor, {
      password: input.password,
      newEmail: "novo@example.com",
    });

    await expect(confirmEmailChange(ctx.deps, actor, { code: "000001" })).rejects.toBeInstanceOf(
      AppError,
    );
  });

  it("aguarda o intervalo de reenvio antes de outro código", async () => {
    const { actor, input } = await accountFixture();
    await requestEmailChange(ctx.deps, actor, {
      password: input.password,
      newEmail: "novo@example.com",
    });

    await expect(
      requestEmailChange(ctx.deps, actor, {
        password: input.password,
        newEmail: "novo@example.com",
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });

    ctx.clock.advance(RESEND_INTERVAL_MS);
    await expect(
      requestEmailChange(ctx.deps, actor, {
        password: input.password,
        newEmail: "novo@example.com",
      }),
    ).resolves.toBeUndefined();
  });
});

describe("exclusão de conta", () => {
  it("pedido exige senha, muda o estado e informa o prazo de sete dias", async () => {
    const { actor, input } = await accountFixture();

    await expect(
      requestAccountDeletion(ctx.deps, actor, { password: "errada-123" }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });

    const result = await requestAccountDeletion(ctx.deps, actor, { password: input.password });
    const requested = new Date(result.deletionRequestedAt).getTime();
    const deadline = new Date(result.deletionDeadline).getTime();

    expect(deadline - requested).toBe(ACCOUNT_RECOVERY_DAYS * 24 * 60 * 60 * 1000);

    const [user] = await ctx.db.select().from(users).where(eq(users.email, input.email));
    expect(user?.status).toBe("pending_deletion");
  });

  it("conta em exclusão continua podendo entrar e cancelar o pedido", async () => {
    const { actor, input } = await accountFixture();
    await requestAccountDeletion(ctx.deps, actor, { password: input.password });

    await expect(
      login(ctx.deps, { identifier: input.email, password: input.password }, null),
    ).resolves.toBeDefined();

    await cancelAccountDeletion(ctx.deps, actor);
    const account = await getAccount(ctx.deps, actor);
    expect(account.status).toBe("active");
    expect(account.deletionRequestedAt).toBeNull();
  });

  it("cancelar sem pedido ativo responde como inexistente", async () => {
    const { actor } = await accountFixture();
    await expect(cancelAccountDeletion(ctx.deps, actor)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("papéis", () => {
  it("conta nova recebe apenas o papel de cliente", async () => {
    const { actor } = await accountFixture();
    const account = await getAccount(ctx.deps, actor);
    expect(account.roles).toEqual(["client"]);
  });
});
