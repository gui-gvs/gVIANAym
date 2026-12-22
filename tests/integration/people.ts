import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import type { Actor } from "@/authorization/actor";
import { signUp, verifyEmail } from "@/modules/auth/service";
import { activateTrainer } from "@/modules/trainers/service";
import { createConnectionCode, confirmConnection } from "@/modules/relationships/service";
import { codeSentTo, validSignup, type TestContext } from "./helpers";

/** CPF com dígitos verificadores válidos, derivado de um seed de nove dígitos. */
export function cpfFrom(seed: string): string {
  const digits = seed.split("").map(Number);
  const check = (length: number): number => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += (digits[i] ?? 0) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  digits.push(check(9));
  digits.push(check(10));
  return digits.join("");
}

let counter = 0;

/** Cria conta verificada e devolve o ator autenticado. */
async function verifiedUser(ctx: TestContext, prefix: string, label: string) {
  counter += 1;
  const username = `${prefix}_${label}_${counter}`.toLowerCase().slice(0, 30);
  const email = `${username}@example.test`;
  const seed = String(100000000 + counter * 7919).slice(0, 9);
  await signUp(
    ctx.deps,
    validSignup({ fullName: `Usuário ${label}`, cpf: cpfFrom(seed), email, username }),
  );
  await verifyEmail(ctx.deps, { email, code: codeSentTo(ctx.mailer, email) }, "vitest");
  const [row] = await ctx.db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (!row) throw new Error("usuário de teste não criado");
  return { id: row.id, email, actor: { kind: "user", userId: row.id } as Actor };
}

/** Personal habilitado. */
export async function trainerOf(ctx: TestContext, label: string) {
  const user = await verifiedUser(ctx, "pt", label);
  await activateTrainer(ctx.db, { email: user.email }, ctx.clock.now());
  return user;
}

/** Aluno sem vínculo. */
export async function studentOf(ctx: TestContext, label: string) {
  return verifiedUser(ctx, "al", label);
}

/** Vincula aluno a personal pelo fluxo real de código de conexão. */
export async function link(
  ctx: TestContext,
  trainer: { actor: Actor },
  student: { actor: Actor },
): Promise<void> {
  const { code } = await createConnectionCode(ctx.deps, trainer.actor);
  await confirmConnection(ctx.deps, student.actor, code);
}
