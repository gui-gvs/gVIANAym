import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { userRoles, users, verificationCodes } from "@/db/schema";
import { createDatabase, type Database } from "@/db/client";
import { resetDatabase, testDatabaseUrl } from "./helpers";

/**
 * Garantias de integridade no próprio banco (ADR-0011). Cada teste tenta uma
 * escrita inválida diretamente em SQL, sem passar pela aplicação.
 */

let db: Database;

/**
 * O Drizzle encapsula o erro do PostgreSQL em "Failed query: ...". O motivo real
 * (nome da constraint violada) fica em `cause`, então a verificação olha os dois.
 */
async function expectDbError(action: Promise<unknown>, pattern: RegExp): Promise<void> {
  const error = await action.then(
    () => {
      throw new Error("esperava violação de constraint, mas a escrita passou");
    },
    (e: unknown) => e,
  );
  const messages = [];
  let current: unknown = error;
  while (current instanceof Error) {
    messages.push(current.message);
    current = current.cause;
  }
  expect(messages.join(" | ")).toMatch(pattern);
}

const base = {
  cpfHash: "a".repeat(64),
  cpfEncrypted: "v1:x:y:z",
  fullName: "Teste",
  birthDate: "1990-01-01",
  email: "teste@example.com",
  username: "teste",
  passwordHash: "hash",
};

beforeAll(() => {
  db = createDatabase(testDatabaseUrl());
});

afterAll(async () => {
  await db.$client.end();
});

beforeEach(async () => {
  await resetDatabase(db);
});

async function insertUser(overrides: Partial<typeof base> = {}) {
  const [row] = await db
    .insert(users)
    .values({ ...base, ...overrides })
    .returning({ id: users.id });
  return row!.id;
}

describe("unicidade sem distinção de maiúsculas", () => {
  it("rejeita e-mail repetido com outra capitalização", async () => {
    await insertUser();

    await expect(
      insertUser({ email: "TESTE@example.com", username: "outro", cpfHash: "b".repeat(64) }),
    ).rejects.toThrow();
  });

  it("rejeita username repetido", async () => {
    await insertUser();

    await expect(
      insertUser({ email: "outro@example.com", cpfHash: "c".repeat(64) }),
    ).rejects.toThrow();
  });

  it("rejeita CPF (hash) repetido", async () => {
    await insertUser();

    await expect(
      insertUser({ email: "outro@example.com", username: "outro", cpfHash: "a".repeat(64) }),
    ).rejects.toThrow();
  });
});

describe("CHECK de normalização e formato", () => {
  it("rejeita e-mail que não está em minúsculas", async () => {
    await expectDbError(insertUser({ email: "Maiusculo@example.com" }), /users_email_normalized/);
  });

  it("rejeita username com maiúsculas ou tamanho inválido", async () => {
    await expectDbError(insertUser({ username: "Ana" }), /users_username_format/);
    await expectDbError(insertUser({ username: "ab" }), /users_username_format/);
  });

  it("aceita username válido com ponto e sublinhado", async () => {
    await expect(insertUser({ username: "ana_souza.2" })).resolves.toBeTruthy();
  });
});

describe("consistência da exclusão de conta", () => {
  it("rejeita conta pendente de exclusão sem data do pedido", async () => {
    await expect(insertUser({})).resolves.toBeTruthy();
    await expectDbError(
      db.execute(
        sql`UPDATE users SET status = 'pending_deletion' WHERE deletion_requested_at IS NULL`,
      ),
      /users_deletion_consistency/,
    );
  });
});

describe("chave primária de papéis", () => {
  it("impede o mesmo papel duas vezes para o mesmo usuário", async () => {
    const id = await insertUser();
    await db.insert(userRoles).values({ userId: id, role: "client" });

    await expectDbError(
      db.insert(userRoles).values({ userId: id, role: "client" }),
      /user_roles_pkey|duplicate key/,
    );
  });

  it("permite papéis diferentes para o mesmo usuário", async () => {
    const id = await insertUser();
    await db.insert(userRoles).values({ userId: id, role: "client" });

    await expect(
      db.insert(userRoles).values({ userId: id, role: "trainer" }),
    ).resolves.toBeDefined();
  });
});

describe("contador de tentativas", () => {
  it("é inteiro e não aceita valor negativo", async () => {
    const id = await insertUser();
    const now = new Date();

    await expectDbError(
      db.insert(verificationCodes).values({
        userId: id,
        purpose: "email",
        targetEmail: "teste@example.com",
        codeHash: "d".repeat(64),
        expiresAt: now,
        attempts: -1,
      }),
      /verification_codes_attempts_range/,
    );

    const column = await db.execute<{ data_type: string }>(
      sql`SELECT data_type FROM information_schema.columns WHERE table_name = 'verification_codes' AND column_name = 'attempts'`,
    );
    expect(column[0]?.data_type).toBe("integer");
  });
});

describe("accessibility como jsonb", () => {
  it("é do tipo jsonb", async () => {
    const column = await db.execute<{ data_type: string }>(
      sql`SELECT data_type FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'accessibility'`,
    );
    expect(column[0]?.data_type).toBe("jsonb");
  });
});
