import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { relationships } from "@/db/schema";
import {
  createPersonalGoal,
  createTrainerGoal,
  listMyGoals,
  listStudentGoalsForTrainer,
  updateGoal,
} from "@/modules/goals/service";
import {
  createMeasurement,
  deleteMeasurement,
  listMyMeasurements,
  listStudentMeasurements,
  updateMeasurement,
} from "@/modules/evolution/service";
import { endRelationship } from "@/modules/relationships/service";
import { createTestContext, resetDatabase, type TestContext } from "./helpers";
import { link, studentOf, trainerOf } from "./people";

let ctx: TestContext;

beforeAll(() => {
  ctx = createTestContext();
});

afterAll(async () => {
  await ctx.db.$client.end();
});

beforeEach(async () => {
  await resetDatabase(ctx.db);
});

async function expectError(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code });
}

const goalInput = {
  name: "Correr 5 km",
  description: null,
  startDate: "2026-12-01",
  dueDate: "2027-03-01",
};

async function endLink(
  trainer: { id: string },
  student: { id: string },
  actor: import("@/authorization/actor").Actor,
) {
  const [rel] = await ctx.db
    .select({ id: relationships.id })
    .from(relationships)
    .where(
      and(
        eq(relationships.trainerId, trainer.id),
        eq(relationships.studentId, student.id),
        eq(relationships.status, "active"),
      ),
    );
  if (!rel) throw new Error("vínculo não encontrado");
  await endRelationship(ctx.deps, actor, rel.id);
}

describe("metas pessoais (REQUISITOS §13.1)", () => {
  it("aluno cria meta; personal só vê quando o aluno compartilha, e apenas com vínculo ativo", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);

    const goal = await createPersonalGoal(ctx.deps, student.actor, {
      ...goalInput,
      sharedWithTrainers: false,
    });
    expect(await listStudentGoalsForTrainer(ctx.deps, trainer.actor, student.id)).toEqual([]);

    await updateGoal(ctx.deps, student.actor, goal.id, { sharedWithTrainers: true });
    const visible = await listStudentGoalsForTrainer(ctx.deps, trainer.actor, student.id);
    expect(visible.map((g) => g.name)).toEqual(["Correr 5 km"]);
    expect(visible[0]?.canEdit).toBe(false);
  });

  it("meta não compartilhada fica invisível ao personal e o aluno a mantém", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await createPersonalGoal(ctx.deps, student.actor, { ...goalInput, sharedWithTrainers: false });

    expect(await listMyGoals(ctx.deps, student.actor)).toHaveLength(1);
    expect(await listStudentGoalsForTrainer(ctx.deps, trainer.actor, student.id)).toHaveLength(0);
  });

  it("personal não altera meta pessoal do aluno", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    const goal = await createPersonalGoal(ctx.deps, student.actor, {
      ...goalInput,
      sharedWithTrainers: true,
    });
    await expectError(updateGoal(ctx.deps, trainer.actor, goal.id, { progress: 10 }), "NOT_FOUND");
  });

  it("valida período e conclusão", async () => {
    const student = await studentOf(ctx, "aluno");
    await expectError(
      createPersonalGoal(ctx.deps, student.actor, {
        ...goalInput,
        dueDate: "2026-11-01",
        sharedWithTrainers: false,
      }),
      "VALIDATION_ERROR",
    );
    const goal = await createPersonalGoal(ctx.deps, student.actor, {
      ...goalInput,
      sharedWithTrainers: false,
    });
    await expectError(
      updateGoal(ctx.deps, student.actor, goal.id, { status: "achieved", progress: 50 }),
      "VALIDATION_ERROR",
    );
    const done = await updateGoal(ctx.deps, student.actor, goal.id, { status: "achieved" });
    expect(done).toMatchObject({ status: "achieved", progress: 100 });
  });
});

describe("metas do personal (REQUISITOS §13.2)", () => {
  it("personal cria meta, aluno vê e atualiza progresso quando é responsável", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);

    const goal = await createTrainerGoal(ctx.deps, trainer.actor, {
      ...goalInput,
      studentId: student.id,
      responsible: "student",
    });
    const mine = await listMyGoals(ctx.deps, student.actor);
    expect(mine[0]).toMatchObject({
      kind: "trainer",
      canUpdateProgress: true,
      canEdit: false,
      trainerName: expect.any(String),
    });

    const updated = await updateGoal(ctx.deps, student.actor, goal.id, { progress: 40 });
    expect(updated.progress).toBe(40);
    await expectError(
      updateGoal(ctx.deps, student.actor, goal.id, { name: "outro nome" }),
      "FORBIDDEN",
    );
  });

  it("aluno não atualiza progresso quando a responsabilidade é do personal", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    const goal = await createTrainerGoal(ctx.deps, trainer.actor, {
      ...goalInput,
      studentId: student.id,
      responsible: "trainer",
    });
    await expectError(updateGoal(ctx.deps, student.actor, goal.id, { progress: 40 }), "FORBIDDEN");
    const updated = await updateGoal(ctx.deps, trainer.actor, goal.id, { progress: 60 });
    expect(updated.progress).toBe(60);
  });

  it("outro personal com vínculo lê, mas não edita; sem vínculo, não vê", async () => {
    const first = await trainerOf(ctx, "um");
    const second = await trainerOf(ctx, "dois");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, first, student);
    await link(ctx, second, student);
    const goal = await createTrainerGoal(ctx.deps, first.actor, {
      ...goalInput,
      studentId: student.id,
      responsible: "trainer",
    });

    const seen = await listStudentGoalsForTrainer(ctx.deps, second.actor, student.id);
    expect(seen[0]).toMatchObject({ canEdit: false });
    await expectError(updateGoal(ctx.deps, second.actor, goal.id, { progress: 5 }), "FORBIDDEN");

    const stranger = await trainerOf(ctx, "estranho");
    await expectError(
      listStudentGoalsForTrainer(ctx.deps, stranger.actor, student.id),
      "NOT_FOUND",
    );
    await expectError(updateGoal(ctx.deps, stranger.actor, goal.id, { progress: 5 }), "NOT_FOUND");
  });

  it("encerrar o vínculo revoga o acesso do personal e o aluno mantém a meta", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await createTrainerGoal(ctx.deps, trainer.actor, {
      ...goalInput,
      studentId: student.id,
      responsible: "student",
    });

    await endLink(trainer, student, student.actor);

    await expectError(listStudentGoalsForTrainer(ctx.deps, trainer.actor, student.id), "NOT_FOUND");
    expect(await listMyGoals(ctx.deps, student.actor)).toHaveLength(1);
  });
});

describe("evolução e medidas (REQUISITOS §14)", () => {
  it("aluno registra medidas; personal com vínculo lê; sem vínculo não lê", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);

    const m = await createMeasurement(ctx.deps, student.actor, {
      recordedOn: "2026-12-20",
      weightKg: 78.5,
      waistCm: 90,
    });
    expect(m).toMatchObject({ weightKg: 78.5, waistCm: 90, heightCm: null });

    const seen = await listStudentMeasurements(ctx.deps, trainer.actor, student.id);
    expect(seen).toHaveLength(1);

    const stranger = await trainerOf(ctx, "estranho");
    await expectError(listStudentMeasurements(ctx.deps, stranger.actor, student.id), "NOT_FOUND");
  });

  it("encerrar o vínculo mantém os registros do aluno e remove o acesso do personal", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await createMeasurement(ctx.deps, student.actor, { recordedOn: "2026-12-20", weightKg: 80 });
    await endLink(trainer, student, student.actor);

    await expectError(listStudentMeasurements(ctx.deps, trainer.actor, student.id), "NOT_FOUND");
    expect(await listMyMeasurements(ctx.deps, student.actor)).toHaveLength(1);
  });

  it("só o dono altera ou remove a medida; medida vazia é recusada", async () => {
    const student = await studentOf(ctx, "aluno");
    const other = await studentOf(ctx, "outro");
    const m = await createMeasurement(ctx.deps, student.actor, {
      recordedOn: "2026-12-20",
      heightCm: 175,
    });

    await expectError(
      updateMeasurement(ctx.deps, other.actor, m.id, { weightKg: 70 }),
      "NOT_FOUND",
    );
    await expectError(deleteMeasurement(ctx.deps, other.actor, m.id), "NOT_FOUND");
    await expectError(
      updateMeasurement(ctx.deps, student.actor, m.id, { heightCm: null }),
      "VALIDATION_ERROR",
    );

    const updated = await updateMeasurement(ctx.deps, student.actor, m.id, { weightKg: 71.2 });
    expect(updated).toMatchObject({ weightKg: 71.2, heightCm: 175 });

    await deleteMeasurement(ctx.deps, student.actor, m.id);
    expect(await listMyMeasurements(ctx.deps, student.actor)).toHaveLength(0);
  });
});
