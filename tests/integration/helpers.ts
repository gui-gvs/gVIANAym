import { randomBytes } from "node:crypto";
import { inject } from "vitest";
import { sql } from "drizzle-orm";
import { createDatabase, type Database } from "@/db/client";
import type { AppDeps } from "@/shared/deps";
import { MemoryMailer } from "@/shared/email/mailer";
import { deriveSecurityKeys } from "@/shared/security/keys";
import type { Clock } from "@/shared/time/clock";
import { signupSchema, type SignupInput } from "@/shared/contracts/account";

/** Relógio controlado pelo teste. */
export class TestClock {
  private current: Date;

  constructor(start: string = "2026-12-21T12:00:00.000Z") {
    this.current = new Date(start);
  }

  readonly now: Clock = () => new Date(this.current.getTime());

  /** Volta o relógio para um instante conhecido (usado entre testes). */
  set(iso: string): void {
    this.current = new Date(iso);
  }

  advance(milliseconds: number): void {
    this.current = new Date(this.current.getTime() + milliseconds);
  }
}

export interface TestContext {
  db: Database;
  deps: AppDeps;
  mailer: MemoryMailer;
  clock: TestClock;
}

/** URL do banco de teste, fornecida pelo global-setup. */
export function testDatabaseUrl(): string {
  return inject("databaseUrl");
}

/** Dependências completas com banco real, e-mail em memória e relógio controlado. */
export function createTestContext(): TestContext {
  const db = createDatabase(testDatabaseUrl());
  const mailer = new MemoryMailer();
  const clock = new TestClock();
  const deps: AppDeps = {
    db,
    mailer,
    keys: deriveSecurityKeys(randomBytes(32).toString("hex")),
    clock: clock.now,
    sessionTtlDays: 14,
    demoMailbox: false,
  };

  return { db, deps, mailer, clock };
}

/** Esvazia todas as tabelas de conta entre os testes. */
export async function resetDatabase(db: Database): Promise<void> {
  await db.execute(
    sql`TRUNCATE TABLE profiles, verification_codes, sessions, user_roles, trainers, relationships, connection_codes, blocks, exercise_authorizations, exercises, users, login_throttles, demo_mailbox RESTART IDENTITY CASCADE`,
  );
}

/** Extrai o código de seis dígitos da última mensagem enviada ao destinatário. */
export function codeSentTo(mailer: MemoryMailer, to: string): string {
  const text = mailer.lastTextTo(to);
  const match = text?.match(/\n\n(\d{6})\n/);

  if (!match?.[1]) {
    throw new Error(`Nenhum código enviado para ${to}`);
  }

  return match[1];
}

/** Dados de cadastro já validados pelo mesmo schema usado pela rota. */
export function validSignup(
  overrides: Partial<Record<keyof SignupInput, unknown>> = {},
): SignupInput {
  return signupSchema.parse({
    fullName: "Ana Souza",
    birthDate: "1990-05-10",
    cpf: "529.982.247-25",
    email: "ana@example.com",
    username: "ana.souza",
    password: "senha-forte-123",
    ...overrides,
  });
}
