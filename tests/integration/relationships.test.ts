import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { blocks, connectionCodes, trainers, users } from "@/db/schema";
import type { Actor } from "@/authorization/actor";
import { signUp, verifyEmail } from "@/modules/auth/service";
import {
  CONNECTION_CODE_TTL_MS,
  MAX_ACTIVE_TRAINERS_PER_STUDENT,
} from "@/modules/relationships/rules";
import { activateTrainer } from "@/modules/trainers/service";
import {
  blockStudent,
  confirmConnection,
  createConnectionCode,
  endRelationship,
  listBlocks,
  listStudentTrainers,
  listTrainerStudents,
  previewConnection,
  unblockStudent,
} from "@/modules/relationships/service";
import {
  codeSentTo,
  createTestContext,
  resetDatabase,
  validSignup,
  type TestContext,
} from "./helpers";

/** CPF com dígitos verificadores válidos, derivado de um seed de nove dígitos. */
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

/** Cria conta com e-mail confirmado e devolve o ator autenticado. */
async function verifiedUser(
  label: string,
): Promise<{ actor: Actor; id: string; username: string }> {
  counter += 1;
  // Username exige de 3 a 30 caracteres de [a-z0-9_.] (REQUISITOS §4.1).
  const username = `usr_${label}_${counter}`.toLowerCase().slice(0, 30);
  const email = `${username}@example.test`;
  const seed = String(100000000 + counter * 7919).slice(0, 9);

  await signUp(
    ctx.deps,
    validSignup({ fullName: `Usuário ${label} ${counter}`, cpf: cpfFrom(seed), email, username }),
  );
  await verifyEmail(ctx.deps, { email, code: codeSentTo(ctx.mailer, email) }, "vitest");

  const [row] = await ctx.db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (!row) throw new Error("usuário de teste não criado");
  return { actor: { kind: "user", userId: row.id }, id: row.id, username };
}

/** Conta verificada e habilitada como personal pelo procedimento operacional. */
async function trainer(label: string) {
  const user = await verifiedUser(label);
  const [row] = await ctx.db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, user.id));
  await activateTrainer(ctx.db, { email: row!.email }, ctx.clock.now());
  return user;
}

/** Gera código do personal e faz o aluno confirmar a conexão. */
async function connect(personal: Actor, student: Actor): Promise<string> {
  const { code } = await createConnectionCode(ctx.deps, personal);
  const view = await confirmConnection(ctx.deps, student, code);
  return view.relationshipId;
}

async function expectError(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("ativação de personal", () => {
  it("habilita conta verificada e é idempotente", async () => {
    const user = await verifiedUser("ativa");
    const [row] = await ctx.db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, user.id));

    const first = await activateTrainer(ctx.db, { email: row!.email }, ctx.clock.now());
    const second = await activateTrainer(ctx.db, { email: row!.email }, ctx.clock.now());

    expect(first.alreadyActive).toBe(false);
    expect(second.alreadyActive).toBe(true);
    const stored = await ctx.db.select().from(trainers).where(eq(trainers.userId, user.id));
    expect(stored).toHaveLength(1);
    expect(stored[0]?.activatedBy).toBe("ops-cli");
  });

  it("recusa conta com e-mail ainda não confirmado", async () => {
    counter += 1;
    const email = `pendente${counter}@example.test`;
    await signUp(
      ctx.deps,
      validSignup({
        fullName: "Pendente Teste",
        cpf: cpfFrom("222333444"),
        email,
        username: `pendente${counter}`,
      }),
    );

    await expectError(activateTrainer(ctx.db, { email }, ctx.clock.now()), "VALIDATION_ERROR");
  });

  it("recusa e-mail inexistente", async () => {
    await expectError(
      activateTrainer(ctx.db, { email: "ninguem@example.test" }, ctx.clock.now()),
      "NOT_FOUND",
    );
  });

  it("só personal habilitado gera código de conexão", async () => {
    const student = await verifiedUser("comum");
    await expectError(createConnectionCode(ctx.deps, student.actor), "FORBIDDEN");
  });
});

describe("código de conexão", () => {
  it("expira em 24 horas e não guarda o código em claro", async () => {
    const personal = await trainer("p");
    const { code, expiresAt } = await createConnectionCode(ctx.deps, personal.actor);

    const expected = ctx.clock.now().getTime() + CONNECTION_CODE_TTL_MS;
    expect(new Date(expiresAt).getTime()).toBe(expected);

    const rows = await ctx.db.select().from(connectionCodes);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.codeHash).not.toContain(code.replace("-", ""));
    expect(rows[0]?.codeHash).toHaveLength(64);
  });

  it("aceita o código com hífen, espaços e minúsculas", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    const { code } = await createConnectionCode(ctx.deps, personal.actor);

    const preview = await previewConnection(
      ctx.deps,
      student.actor,
      ` ${code.toLowerCase().replace("-", " ")} `,
    );
    expect(preview.trainer.username).toBe(personal.username);
  });

  it("é de uso único", async () => {
    const personal = await trainer("p");
    const first = await verifiedUser("aluno");
    const second = await verifiedUser("outro");
    const { code } = await createConnectionCode(ctx.deps, personal.actor);

    await confirmConnection(ctx.deps, first.actor, code);
    await expectError(confirmConnection(ctx.deps, second.actor, code), "CODE_INVALID");
  });

  it("expira após 24 horas", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    const { code } = await createConnectionCode(ctx.deps, personal.actor);

    ctx.clock.advance(CONNECTION_CODE_TTL_MS);
    await expectError(previewConnection(ctx.deps, student.actor, code), "CODE_INVALID");
  });

  it("aluno vê o nome do personal antes de confirmar", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    const { code } = await createConnectionCode(ctx.deps, personal.actor);

    const preview = await previewConnection(ctx.deps, student.actor, code);
    expect(preview.trainer.username).toBe(personal.username);
    expect(preview.trainer.fullName).toContain("Usuário p");
  });

  it("código inexistente e formato inválido recebem a mesma resposta", async () => {
    const student = await verifiedUser("aluno");
    await expectError(previewConnection(ctx.deps, student.actor, "ZZZZZ-ZZZZZ"), "CODE_INVALID");
    await expectError(previewConnection(ctx.deps, student.actor, "curto"), "CODE_INVALID");
  });

  it("personal não pode usar o próprio código", async () => {
    const personal = await trainer("p");
    const { code } = await createConnectionCode(ctx.deps, personal.actor);
    await expectError(confirmConnection(ctx.deps, personal.actor, code), "CODE_INVALID");
  });

  it("após 5 tentativas erradas, o aluno fica temporariamente bloqueado", async () => {
    const student = await verifiedUser("aluno");
    for (let i = 0; i < 5; i++) {
      await expectError(previewConnection(ctx.deps, student.actor, "AAAAA-AAAAA"), "CODE_INVALID");
    }
    await expectError(previewConnection(ctx.deps, student.actor, "AAAAA-AAAAA"), "RATE_LIMITED");
  });

  it("dois resgates simultâneos do mesmo código: só um vence", async () => {
    const personal = await trainer("p");
    const first = await verifiedUser("corrida1");
    const second = await verifiedUser("corrida2");
    const { code } = await createConnectionCode(ctx.deps, personal.actor);

    const results = await Promise.allSettled([
      confirmConnection(ctx.deps, first.actor, code),
      confirmConnection(ctx.deps, second.actor, code),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  });
});

describe("vínculos", () => {
  it("cria vínculo ativo visível para aluno e personal", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    await connect(personal.actor, student.actor);

    const mine = await listStudentTrainers(ctx.deps, student.actor);
    expect(mine).toHaveLength(1);
    expect(mine[0]?.trainerUsername).toBe(personal.username);

    const students = await listTrainerStudents(ctx.deps, personal.actor);
    expect(students.map((s) => s.studentId)).toEqual([student.id]);
    expect(students[0]?.blocked).toBe(false);
  });

  it("impede vínculo duplicado com o mesmo personal", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    await connect(personal.actor, student.actor);

    const { code } = await createConnectionCode(ctx.deps, personal.actor);
    await expectError(confirmConnection(ctx.deps, student.actor, code), "CONFLICT");
  });

  it("aluno tem no máximo dois personais ativos", async () => {
    expect(MAX_ACTIVE_TRAINERS_PER_STUDENT).toBe(2);
    const student = await verifiedUser("aluno");
    const first = await trainer("p1");
    const second = await trainer("p2");
    const third = await trainer("p3");

    await connect(first.actor, student.actor);
    await connect(second.actor, student.actor);

    const { code } = await createConnectionCode(ctx.deps, third.actor);
    await expectError(confirmConnection(ctx.deps, student.actor, code), "CONFLICT");
    expect(await listStudentTrainers(ctx.deps, student.actor)).toHaveLength(2);
  });

  it("dois personais enxergam o mesmo aluno enquanto ambos estiverem ativos", async () => {
    const student = await verifiedUser("aluno");
    const first = await trainer("p1");
    const second = await trainer("p2");
    await connect(first.actor, student.actor);
    await connect(second.actor, student.actor);

    expect(await listTrainerStudents(ctx.deps, first.actor)).toHaveLength(1);
    expect(await listTrainerStudents(ctx.deps, second.actor)).toHaveLength(1);
  });

  it("encerramento pelo personal retira o acesso dele e mantém o vínculo como histórico", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    const relationshipId = await connect(personal.actor, student.actor);

    await endRelationship(ctx.deps, personal.actor, relationshipId);

    expect(await listTrainerStudents(ctx.deps, personal.actor)).toEqual([]);
    expect(await listStudentTrainers(ctx.deps, student.actor)).toEqual([]);
    await expectError(endRelationship(ctx.deps, personal.actor, relationshipId), "CONFLICT");
  });

  it("encerramento pelo aluno é aceito e registrado", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    const relationshipId = await connect(personal.actor, student.actor);

    await endRelationship(ctx.deps, student.actor, relationshipId);
    expect(await listStudentTrainers(ctx.deps, student.actor)).toEqual([]);
  });

  it("nova conexão após encerramento é um vínculo novo", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    const first = await connect(personal.actor, student.actor);
    await endRelationship(ctx.deps, personal.actor, first);

    const second = await connect(personal.actor, student.actor);
    expect(second).not.toBe(first);
    expect(await listStudentTrainers(ctx.deps, student.actor)).toHaveLength(1);
  });

  it("terceiro não encerra vínculo alheio, e a resposta não revela que existe", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    const stranger = await verifiedUser("intruso");
    const relationshipId = await connect(personal.actor, student.actor);

    await expectError(endRelationship(ctx.deps, stranger.actor, relationshipId), "NOT_FOUND");
    expect(await listStudentTrainers(ctx.deps, student.actor)).toHaveLength(1);
  });

  it("aluno comum não acessa a lista de alunos de personal", async () => {
    const student = await verifiedUser("aluno");
    await expectError(listTrainerStudents(ctx.deps, student.actor), "FORBIDDEN");
  });
});

describe("bloqueio", () => {
  it("bloqueado não consegue conectar com o personal", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    await blockStudent(ctx.deps, personal.actor, student.id);

    const { code } = await createConnectionCode(ctx.deps, personal.actor);
    await expectError(previewConnection(ctx.deps, student.actor, code), "CODE_INVALID");
    await expectError(confirmConnection(ctx.deps, student.actor, code), "CODE_INVALID");
  });

  it("código gerado antes do bloqueio também deixa de funcionar", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    const { code } = await createConnectionCode(ctx.deps, personal.actor);

    await blockStudent(ctx.deps, personal.actor, student.id);
    await expectError(confirmConnection(ctx.deps, student.actor, code), "CODE_INVALID");
  });

  it("desbloqueio permite nova conexão", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    await blockStudent(ctx.deps, personal.actor, student.id);
    await unblockStudent(ctx.deps, personal.actor, student.id);

    await connect(personal.actor, student.actor);
    expect(await listStudentTrainers(ctx.deps, student.actor)).toHaveLength(1);
  });

  it("não bloqueia duas vezes e não desbloqueia o que não está bloqueado", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    await blockStudent(ctx.deps, personal.actor, student.id);

    await expectError(blockStudent(ctx.deps, personal.actor, student.id), "CONFLICT");
    await unblockStudent(ctx.deps, personal.actor, student.id);
    await expectError(unblockStudent(ctx.deps, personal.actor, student.id), "NOT_FOUND");
  });

  it("o histórico de bloqueios é preservado após desbloquear", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    await blockStudent(ctx.deps, personal.actor, student.id);
    await unblockStudent(ctx.deps, personal.actor, student.id);

    const rows = await ctx.db.select().from(blocks);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.unblockedAt).not.toBeNull();
    expect(await listBlocks(ctx.deps, personal.actor)).toEqual([]);
  });

  it("personal não bloqueia a própria conta nem contas inexistentes", async () => {
    const personal = await trainer("p");
    await expectError(blockStudent(ctx.deps, personal.actor, personal.id), "VALIDATION_ERROR");
    await expectError(
      blockStudent(ctx.deps, personal.actor, "00000000-0000-4000-8000-000000000000"),
      "NOT_FOUND",
    );
  });

  it("aluno comum não bloqueia ninguém", async () => {
    const student = await verifiedUser("aluno");
    const other = await verifiedUser("outro");
    await expectError(blockStudent(ctx.deps, student.actor, other.id), "FORBIDDEN");
  });

  it("bloqueio não encerra vínculo ativo (decisão registrada, a confirmar)", async () => {
    const personal = await trainer("p");
    const student = await verifiedUser("aluno");
    await connect(personal.actor, student.actor);
    await blockStudent(ctx.deps, personal.actor, student.id);

    const students = await listTrainerStudents(ctx.deps, personal.actor);
    expect(students[0]?.blocked).toBe(true);
    expect(await listStudentTrainers(ctx.deps, student.actor)).toHaveLength(1);
  });
});

describe("integridade no banco", () => {
  it("personal habilitado tem papel trainer e linha em trainers", async () => {
    const personal = await trainer("p");
    const rows = await ctx.db.select().from(trainers).where(eq(trainers.userId, personal.id));
    expect(rows).toHaveLength(1);
  });
});
