/**
 * Dados de demonstração (AGENTS §9). Cria um personal de exemplo, Guilherme Viana,
 * e alguns alunos fictícios, todos com vínculo ativo. Os dados são identificados
 * pelo domínio example.test, que não recebe e-mails.
 *
 * Uso:
 *   DEMO_PASSWORD="<senha de sua escolha, 8 a 128 caracteres>" npm run seed:demo
 *
 * É idempotente: contas já existentes são mantidas. A senha não é gravada em
 * arquivo nem exibida; quem precisar de outra pode redefini-la pela caixa simulada.
 * Nunca execute no banco de produção.
 */
import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { getServerEnv } from "@/shared/config/env";
import type { AppDeps } from "@/shared/deps";
import { MemoryMailer } from "@/shared/email/mailer";
import { signupSchema } from "@/shared/contracts/account";
import { systemClock } from "@/shared/time/clock";
import { deriveSecurityKeys } from "@/shared/security/keys";
import { signUp, verifyEmail } from "@/modules/auth/service";
import { activateTrainer } from "@/modules/trainers/service";
import { confirmConnection, createConnectionCode } from "@/modules/relationships/service";
import type { Actor } from "@/authorization/actor";

const DEMO_DOMAIN = "example.test";

const trainerSeed = { fullName: "Guilherme Viana", username: "guilherme.viana" };
const studentSeeds = [
  { fullName: "Marina Alves", username: "marina.alves" },
  { fullName: "Bruno Sato", username: "bruno.sato" },
  { fullName: "Larissa Nunes", username: "larissa.nunes" },
  { fullName: "Diego Ferraz", username: "diego.ferraz" },
  { fullName: "Helena Prado", username: "helena.prado" },
];

/** CPF sintético com dígitos verificadores válidos. Não corresponde a pessoa real. */
function syntheticCpf(): string {
  const digits = Array.from({ length: 9 }, () => randomInt(10));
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

async function ensureVerifiedAccount(
  deps: AppDeps,
  mailer: MemoryMailer,
  seed: { fullName: string; username: string },
  password: string,
): Promise<{ actor: Actor; created: boolean }> {
  const email = `${seed.username}@${DEMO_DOMAIN}`;
  const [existing] = await deps.db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email));

  if (existing) {
    return { actor: { kind: "user", userId: existing.id }, created: false };
  }

  const input = signupSchema.parse({
    fullName: seed.fullName,
    birthDate: "1990-05-10",
    cpf: syntheticCpf(),
    email,
    username: seed.username,
    password,
  });
  await signUp(deps, input);

  const text = mailer.lastTextTo(email);
  const code = text?.match(/\n\n(\d{6})\n/)?.[1];
  if (!code) throw new Error("Código de confirmação não gerado para a conta de demonstração.");
  await verifyEmail(deps, { email, code }, "seed-demo");

  const [created] = await deps.db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email));
  if (!created) throw new Error("Conta de demonstração não encontrada após o cadastro.");
  return { actor: { kind: "user", userId: created.id }, created: true };
}

async function main(): Promise<void> {
  const password = process.env.DEMO_PASSWORD ?? "";
  if (password.length < 8) {
    console.error(
      'Defina DEMO_PASSWORD com 8 a 128 caracteres. Ex.: DEMO_PASSWORD="..." npm run seed:demo',
    );
    process.exitCode = 2;
    return;
  }

  const env = getServerEnv();
  const db = getDb();
  const mailer = new MemoryMailer();
  const deps: AppDeps = {
    db,
    mailer,
    keys: deriveSecurityKeys(env.APP_SECRET),
    clock: systemClock,
    sessionTtlDays: env.SESSION_TTL_DAYS,
    demoMailbox: false,
  };

  try {
    const trainer = await ensureVerifiedAccount(deps, mailer, trainerSeed, password);
    await activateTrainer(
      db,
      { email: `${trainerSeed.username}@${DEMO_DOMAIN}`, operator: "seed-demo" },
      new Date(),
    );

    let linked = 0;
    for (const seed of studentSeeds) {
      const student = await ensureVerifiedAccount(deps, mailer, seed, password);
      const { code } = await createConnectionCode(deps, trainer.actor);
      try {
        await confirmConnection(deps, student.actor, code);
        linked += 1;
      } catch (error) {
        // Já vinculado em execução anterior: mantém o estado existente.
        if ((error as { code?: string }).code !== "CONFLICT") throw error;
      }
    }

    console.log(
      `Demonstração pronta: personal ${trainerSeed.username}@${DEMO_DOMAIN}, ${studentSeeds.length} alunos de exemplo (${linked} conexões criadas nesta execução).`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro desconhecido.";
    console.error(`Falha ao criar a demonstração: ${message}`);
    process.exitCode = 1;
  } finally {
    await db.$client.end();
  }
}

void main();
