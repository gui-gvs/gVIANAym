import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { relationships } from "@/db/schema";
import { addCentralExercise } from "@/modules/exercises/service";
import { createPersonalGoal, createTrainerGoal } from "@/modules/goals/service";
import { createMeasurement } from "@/modules/evolution/service";
import { createNote } from "@/modules/messaging/service";
import { createReview } from "@/modules/reviews/service";
import { endRelationship } from "@/modules/relationships/service";
import {
  exportStudentCsv,
  exportStudentPdf,
  exportTrainerReviewsCsv,
  exportTrainerStudentsCsv,
} from "@/modules/reports/service";
import { assignWorkout, createWorkout } from "@/modules/workouts/service";
import { assignWorkoutSchema, workoutInputSchema } from "@/shared/contracts/workouts";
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

function addOneWeek(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 7);
  return date.toISOString().slice(0, 10);
}

async function assignedWorkout(
  trainer: { actor: import("@/authorization/actor").Actor },
  studentId: string,
) {
  const exercise = await addCentralExercise(
    ctx.db,
    {
      name: "Agachamento livre",
      description: null,
      muscleGroup: "legs",
      defaultSets: 3,
      defaultReps: "10",
      defaultRestSeconds: 60,
      defaultLoadKg: null,
      imageUrl: null,
      videoUrl: null,
    },
    { isDemo: true, now: ctx.clock.now() },
  );
  const workout = await createWorkout(
    ctx.deps,
    trainer.actor,
    workoutInputSchema.parse({
      name: "Pernas da semana",
      items: [
        {
          exerciseId: exercise.id,
          sets: 3,
          reps: "10",
          restSeconds: 60,
          loadKg: null,
          notes: null,
        },
      ],
    }),
  );
  const today = ctx.clock.now().toISOString().slice(0, 10);
  await assignWorkout(
    ctx.deps,
    trainer.actor,
    workout.id,
    assignWorkoutSchema.parse({
      studentId,
      scheduleKind: "fixed_period",
      periodStart: today,
      periodEnd: addOneWeek(today),
    }),
  );
}

describe("exportações e relatórios (REQUISITOS §17, §18 regra 10)", () => {
  it("lista de alunos traz só os vínculos ativos", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const active = await studentOf(ctx, "ativo");
    const former = await studentOf(ctx, "saiu");
    await link(ctx, trainer, active);
    await link(ctx, trainer, former);
    await endLink(trainer, former, former.actor);

    const csv = await exportTrainerStudentsCsv(ctx.deps, trainer.actor);
    expect(csv).toContain("Usuário ativo");
    expect(csv).not.toContain("Usuário saiu");
  });

  it("treinos e frequência do aluno com vínculo ativo; o personal sem vínculo recebe NOT_FOUND", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    const stranger = await trainerOf(ctx, "estranho");
    await link(ctx, trainer, student);
    await assignedWorkout(trainer, student.id);

    const workouts = await exportStudentCsv(ctx.deps, trainer.actor, "workouts", student.id);
    expect(workouts).toContain("Pernas da semana");
    const frequency = await exportStudentCsv(ctx.deps, trainer.actor, "frequency", student.id);
    expect(frequency).toContain("Total de treinos");

    await expectError(
      exportStudentCsv(ctx.deps, stranger.actor, "workouts", student.id),
      "NOT_FOUND",
    );
  });

  it("após o encerramento, o personal perde a exportação e o aluno continua exportando os próprios dados", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await createMeasurement(ctx.deps, student.actor, { recordedOn: "2026-12-20", weightKg: 81 });
    await endLink(trainer, student, student.actor);

    await expectError(
      exportStudentCsv(ctx.deps, trainer.actor, "measurements", student.id),
      "NOT_FOUND",
    );
    await expectError(exportStudentPdf(ctx.deps, trainer.actor, student.id), "NOT_FOUND");

    const own = await exportStudentCsv(ctx.deps, student.actor, "measurements");
    expect(own).toContain("2026-12-20");
    expect(own).toContain("81");
  });

  it("aluno não exporta dados de outro aluno, nem como personal", async () => {
    const student = await studentOf(ctx, "aluno");
    const other = await studentOf(ctx, "outro");
    await expectError(exportStudentCsv(ctx.deps, student.actor, "workouts", other.id), "FORBIDDEN");
  });

  it("metas pessoais não compartilhadas não saem no relatório do personal", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await createPersonalGoal(ctx.deps, student.actor, {
      name: "Meta secreta",
      description: null,
      startDate: "2026-12-01",
      dueDate: "2027-01-01",
      sharedWithTrainers: false,
    });
    await createTrainerGoal(ctx.deps, trainer.actor, {
      studentId: student.id,
      name: "Meta do personal",
      description: null,
      startDate: "2026-12-01",
      dueDate: "2027-01-01",
      responsible: "student",
    });

    const csv = await exportStudentCsv(ctx.deps, trainer.actor, "goals", student.id);
    expect(csv).toContain("Meta do personal");
    expect(csv).not.toContain("Meta secreta");
  });

  it("PDF do aluno e do personal são arquivos PDF válidos", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await createNote(ctx.deps, trainer.actor, student.id, {
      kind: "notice",
      visibility: "student",
      body: "Atenção à postura.",
    });
    await createMeasurement(ctx.deps, student.actor, { recordedOn: "2026-12-20", weightKg: 80 });

    const fromTrainer = await exportStudentPdf(ctx.deps, trainer.actor, student.id);
    const fromStudent = await exportStudentPdf(ctx.deps, student.actor);
    for (const bytes of [fromTrainer, fromStudent]) {
      expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
      expect(bytes.byteLength).toBeGreaterThan(1000);
    }
  });

  it("avaliações exportadas são só as recebidas pelo personal", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const other = await trainerOf(ctx, "outro");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);
    await link(ctx, other, student);
    await createReview(ctx.deps, student.actor, trainer.id, { rating: 5, comment: "Excelente" });
    await createReview(ctx.deps, student.actor, other.id, {
      rating: 1,
      comment: "Não é para este personal",
    });

    const csv = await exportTrainerReviewsCsv(ctx.deps, trainer.actor);
    expect(csv).toContain("Excelente");
    expect(csv).not.toContain("Não é para este personal");
  });
});
