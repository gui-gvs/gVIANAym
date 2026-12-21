import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { POST as signupPost } from "@/app/api/v1/auth/signup/route";
import { POST as verifyPost } from "@/app/api/v1/auth/verify-email/route";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { POST as logoutPost } from "@/app/api/v1/auth/logout/route";
import { GET as meGet } from "@/app/api/v1/users/me/route";
import { GET as sessionsGet } from "@/app/api/v1/sessions/route";
import { DELETE as sessionDelete } from "@/app/api/v1/sessions/[id]/route";
import { setAppDeps } from "@/shared/deps";
import {
  codeSentTo,
  createTestContext,
  resetDatabase,
  validSignup,
  type TestContext,
} from "./helpers";

/**
 * Contrato HTTP dos Route Handlers, com o banco real e as dependências de teste.
 */

let ctx: TestContext;

beforeAll(() => {
  ctx = createTestContext();
  setAppDeps(ctx.deps);
});

afterAll(async () => {
  setAppDeps(undefined);
  await ctx.db.$client.end();
});

beforeEach(async () => {
  await resetDatabase(ctx.db);
  ctx.mailer.messages.length = 0;
});

function jsonRequest(url: string, body: unknown, init: RequestInit = {}): Request {
  return new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(init.headers as Record<string, string>) },
    body: JSON.stringify(body),
  });
}

function sessionCookieFrom(response: Response): string {
  const header = response.headers.get("set-cookie") ?? "";
  const match = header.match(/gvianaym_session=([^;]+)/);
  if (!match?.[1]) throw new Error("cookie de sessão ausente");
  return match[1];
}

async function signedInCookie(): Promise<string> {
  const input = validSignup();
  await signupPost(jsonRequest("/api/v1/auth/signup", input));
  const code = codeSentTo(ctx.mailer, input.email);
  const response = await verifyPost(
    jsonRequest("/api/v1/auth/verify-email", { email: input.email, code }),
  );
  return sessionCookieFrom(response);
}

describe("POST /api/v1/auth/signup", () => {
  it("responde 201 e não devolve senha nem CPF", async () => {
    const input = validSignup();
    const response = await signupPost(jsonRequest("/api/v1/auth/signup", input));
    const body = await response.text();

    expect(response.status).toBe(201);
    expect(body).not.toContain(input.password);
    expect(body).not.toContain("52998224725");
  });

  it("recusa corpo que não é JSON, para barrar CSRF por formulário", async () => {
    const request = new Request("http://localhost/api/v1/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "email=ana%40example.com",
    });

    const response = await signupPost(request);
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("responde 400 com campos inválidos no formato único de erro", async () => {
    const response = await signupPost(
      jsonRequest("/api/v1/auth/signup", { ...validSignup(), cpf: "123" }),
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.fields.map((f: { field: string }) => f.field)).toContain("cpf");
  });

  it("responde 409 com conflito por campo", async () => {
    const input = validSignup();
    await signupPost(jsonRequest("/api/v1/auth/signup", input));

    const response = await signupPost(jsonRequest("/api/v1/auth/signup", input));
    expect(response.status).toBe(409);
  });
});

describe("POST /api/v1/auth/verify-email e login", () => {
  it("verificação define cookie de sessão HttpOnly e SameSite=Lax", async () => {
    const input = validSignup();
    await signupPost(jsonRequest("/api/v1/auth/signup", input));
    const code = codeSentTo(ctx.mailer, input.email);

    const response = await verifyPost(
      jsonRequest("/api/v1/auth/verify-email", { email: input.email, code }),
    );
    const cookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(200);
    expect(cookie).toContain("gvianaym_session=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).toMatch(/Max-Age=\d+/);
  });

  it("código errado responde 400 CODE_INVALID", async () => {
    const input = validSignup();
    await signupPost(jsonRequest("/api/v1/auth/signup", input));
    const wrong = codeSentTo(ctx.mailer, input.email) === "000000" ? "111111" : "000000";

    const response = await verifyPost(
      jsonRequest("/api/v1/auth/verify-email", { email: input.email, code: wrong }),
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("CODE_INVALID");
  });

  it("requisição sem JSON é recusada mesmo sem corpo (logout)", async () => {
    const cookie = await signedInCookie();
    const response = await logoutPost(
      new Request("http://localhost/api/v1/auth/logout", {
        method: "POST",
        headers: { cookie: `gvianaym_session=${cookie}` },
      }),
    );

    expect(response.status).toBe(400);
  });

  it("login com senha errada responde 401 sem revelar qual campo falhou", async () => {
    const response = await loginPost(
      jsonRequest("/api/v1/auth/login", { identifier: "ninguem", password: "errada-123" }),
    );
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error.message).toBe("E-mail, usuário ou senha inválidos.");
  });
});

describe("rotas autenticadas", () => {
  it("GET /users/me sem cookie responde 401", async () => {
    const response = await meGet(new Request("http://localhost/api/v1/users/me"));
    expect(response.status).toBe(401);
  });

  it("GET /users/me com cookie devolve a conta com CPF mascarado", async () => {
    const cookie = await signedInCookie();
    const response = await meGet(
      new Request("http://localhost/api/v1/users/me", {
        headers: { cookie: `gvianaym_session=${cookie}` },
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.cpfMasked).toBe("***.***.***-25");
    expect(JSON.stringify(body)).not.toContain("52998224725");
  });

  it("GET /sessions lista a sessão atual", async () => {
    const cookie = await signedInCookie();
    const response = await sessionsGet(
      new Request("http://localhost/api/v1/sessions", {
        headers: { cookie: `gvianaym_session=${cookie}` },
      }),
    );
    const body = await response.json();

    expect(body.sessions).toHaveLength(1);
    expect(body.sessions[0].current).toBe(true);
    expect(JSON.stringify(body)).not.toContain(cookie);
  });

  it("DELETE /sessions/[id] com identificador inválido responde 400", async () => {
    const cookie = await signedInCookie();
    const response = await sessionDelete(
      new Request("http://localhost/api/v1/sessions/nao-e-uuid", {
        method: "DELETE",
        headers: { cookie: `gvianaym_session=${cookie}` },
      }),
      { params: Promise.resolve({ id: "nao-e-uuid" }) },
    );

    expect(response.status).toBe(400);
  });

  it("logout limpa o cookie e encerra a sessão", async () => {
    const cookie = await signedInCookie();
    const response = await logoutPost(
      new Request("http://localhost/api/v1/auth/logout", {
        method: "POST",
        headers: { cookie: `gvianaym_session=${cookie}`, "content-type": "application/json" },
      }),
    );

    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");

    const after = await meGet(
      new Request("http://localhost/api/v1/users/me", {
        headers: { cookie: `gvianaym_session=${cookie}` },
      }),
    );
    expect(after.status).toBe(401);
  });
});
