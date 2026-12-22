import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import type { Actor } from "@/authorization/actor";
import { signUp, verifyEmail } from "@/modules/auth/service";
import { activateTrainer } from "@/modules/trainers/service";
import {
  addCentralExercise,
  archivePrivateExercise,
  createPrivateExercise,
  getExercise,
  grantAuthorization,
  listAuthorizations,
  listExercises,
  revokeAuthorization,
  updatePrivateExercise,
} from "@/modules/exercises/service";
import type { ExerciseInput } from "@/shared/contracts/exercises";
import {
  codeSentTo,
  createTestContext,
  resetDatabase,
  validSignup,
  type TestContext,
} from "./helpers";

function cpfFrom(seed: string): string {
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

let ctx: TestContext;
let counter = 0;

beforeAll(() => {
  ctx = createTestContext();
});

afterAll(async () => {
  await ctx.db.$client.end();
});

beforeEach(async () => {
  await resetDatabase(ctx.db);
  counter = 0;
});

/** Personal habilitado (conta verificada + ativação), com ator autenticado. */
async function trainer(label: string): Promise<{ actor: Actor; id: string; username: string }> {
  counter += 1;
  const username = `pt_${label}_${counter}`.toLowerCase().slice(0, 30);
  const email = `${username}@example.test`;
  const seed = String(100000000 + counter * 7919).slice(0, 9);

  await signUp(
    ctx.deps,
    validSignup({ fullName: `Personal ${label}`, cpf: cpfFrom(seed), email, username }),
  );
  await verifyEmail(ctx.deps, { email, code: codeSentTo(ctx.mailer, email) }, "vitest");
  const [row] = await ctx.db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (!row) throw new Error("usuário de teste não criado");
  await activateTrainer(ctx.db, { email }, ctx.clock.now());
  return { actor: { kind: "user", userId: row.id }, id: row.id, username };
}

/** Aluno verificado (não personal). */
async function student(label: string): Promise<Actor> {
  counter += 1;
  const username = `al_${label}_${counter}`.toLowerCase().slice(0, 30);
  const email = `${username}@example.test`;
  const seed = String(100000000 + counter * 7919).slice(0, 9);
  await signUp(
    ctx.deps,
    validSignup({ fullName: `Aluno ${label}`, cpf: cpfFrom(seed), email, username }),
  );
  await verifyEmail(ctx.deps, { email, code: codeSentTo(ctx.mailer, email) }, "vitest");
  const [row] = await ctx.db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (!row) throw new Error("usuário de teste não criado");
  return { kind: "user", userId: row.id };
}

function input(overrides: Partial<ExerciseInput> = {}): ExerciseInput {
  return {
    name: "Supino inclinado",
    description: "Banco a 30 graus.",
    muscleGroup: "chest",
    defaultSets: 3,
    defaultReps: "8-10",
    defaultRestSeconds: 90,
    defaultLoadKg: 40,
    imageUrl: null,
    videoUrl: null,
    ...overrides,
  };
}

async function expectError(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("biblioteca de exercícios", () => {
  it("central é visível a todos os personais e imutável via serviço", async () => {
    const owner = await trainer("dono");
    const other = await trainer("outro");
    const central = await addCentralExercise(ctx.db, input({ name: "Agachamento" }), {
      isDemo: true,
      now: ctx.clock.now(),
    });

    const visible = await listExercises(ctx.deps, other.actor, {});
    expect(visible.map((e) => e.id)).toContain(central.id);
    expect(visible.find((e) => e.id === central.id)).toMatchObject({
      scope: "central",
      canEdit: false,
      isDemo: true,
    });

    await expectError(
      updatePrivateExercise(ctx.deps, owner.actor, central.id, input()),
      "FORBIDDEN",
    );
    await expectError(archivePrivateExercise(ctx.deps, owner.actor, central.id), "FORBIDDEN");
  });

  it("exercício particular é visível só ao dono e a quem foi autorizado", async () => {
    const owner = await trainer("autor");
    const granted = await trainer("autorizado");
    const stranger = await trainer("estranho");
    const created = await createPrivateExercise(ctx.deps, owner.actor, input());

    expect(created).toMatchObject({ scope: "private", canEdit: true, muscleGroupLabel: "Peito" });
    await expectError(getExercise(ctx.deps, stranger.actor, created.id), "NOT_FOUND");

    await grantAuthorization(ctx.deps, owner.actor, created.id, granted.username);
    const view = await getExercise(ctx.deps, granted.actor, created.id);
    expect(view.canEdit).toBe(false);
    await expectError(
      updatePrivateExercise(ctx.deps, granted.actor, created.id, input()),
      "FORBIDDEN",
    );
  });

  it("só o dono altera o exercício particular", async () => {
    const owner = await trainer("editor");
    const created = await createPrivateExercise(ctx.deps, owner.actor, input());
    const updated = await updatePrivateExercise(
      ctx.deps,
      owner.actor,
      created.id,
      input({ name: "Supino inclinado com halteres", defaultLoadKg: 22.5 }),
    );
    expect(updated).toMatchObject({ name: "Supino inclinado com halteres", defaultLoadKg: 22.5 });
  });

  it("excluir arquiva: some da lista e não pode mais ser editado", async () => {
    const owner = await trainer("arquiva");
    const created = await createPrivateExercise(ctx.deps, owner.actor, input());

    await archivePrivateExercise(ctx.deps, owner.actor, created.id);

    const list = await listExercises(ctx.deps, owner.actor, {});
    expect(list.map((e) => e.id)).not.toContain(created.id);
    await expectError(
      updatePrivateExercise(ctx.deps, owner.actor, created.id, input()),
      "CONFLICT",
    );
    await expect(
      archivePrivateExercise(ctx.deps, owner.actor, created.id),
    ).resolves.toBeUndefined();
  });

  it("autorização só pode ser concedida a personal habilitado e não duplica", async () => {
    const owner = await trainer("concede");
    const plain = await student("sempapel");
    const created = await createPrivateExercise(ctx.deps, owner.actor, input());

    await expectError(
      grantAuthorization(ctx.deps, owner.actor, created.id, "al_sempapel_nada"),
      "NOT_FOUND",
    );
    await expectError(
      grantAuthorization(ctx.deps, owner.actor, created.id, owner.username),
      "VALIDATION_ERROR",
    );

    const studentRow = await ctx.db
      .select({ username: users.username })
      .from(users)
      .where(eq(users.id, (plain as { userId: string }).userId));
    await expectError(
      grantAuthorization(ctx.deps, owner.actor, created.id, studentRow[0]!.username),
      "NOT_FOUND",
    );

    const colleague = await trainer("colega");
    await grantAuthorization(ctx.deps, owner.actor, created.id, colleague.username);
    await expectError(
      grantAuthorization(ctx.deps, owner.actor, created.id, colleague.username),
      "CONFLICT",
    );
    expect(await listAuthorizations(ctx.deps, owner.actor, created.id)).toHaveLength(1);
  });

  it("revogação retira o acesso sem afetar o dono", async () => {
    const owner = await trainer("revoga");
    const colleague = await trainer("revogado");
    const created = await createPrivateExercise(ctx.deps, owner.actor, input());
    await grantAuthorization(ctx.deps, owner.actor, created.id, colleague.username);

    await revokeAuthorization(ctx.deps, owner.actor, created.id, colleague.id);

    await expectError(getExercise(ctx.deps, colleague.actor, created.id), "NOT_FOUND");
    expect((await getExercise(ctx.deps, owner.actor, created.id)).canEdit).toBe(true);
    await expectError(
      revokeAuthorization(ctx.deps, owner.actor, created.id, colleague.id),
      "NOT_FOUND",
    );
  });

  it("aluno sem papel personal não acessa a biblioteca", async () => {
    const actor = await student("bloqueado");
    await expectError(listExercises(ctx.deps, actor, {}), "FORBIDDEN");
  });

  it("filtros por grupo muscular e busca por nome", async () => {
    const owner = await trainer("filtros");
    await createPrivateExercise(
      ctx.deps,
      owner.actor,
      input({ name: "Rosca martelo", muscleGroup: "biceps" }),
    );
    await createPrivateExercise(
      ctx.deps,
      owner.actor,
      input({ name: "Rosca scott", muscleGroup: "biceps" }),
    );
    await createPrivateExercise(
      ctx.deps,
      owner.actor,
      input({ name: "Supino", muscleGroup: "chest" }),
    );

    const biceps = await listExercises(ctx.deps, owner.actor, { group: "biceps" });
    expect(biceps.map((e) => e.name).sort()).toEqual(["Rosca martelo", "Rosca scott"]);

    const busca = await listExercises(ctx.deps, owner.actor, { q: "scott" });
    expect(busca.map((e) => e.name)).toEqual(["Rosca scott"]);
  });
});
