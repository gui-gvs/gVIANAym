import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { auditEvents } from "@/db/schema";
import type { Actor } from "@/authorization/actor";
import { blockStudent } from "@/modules/relationships/service";
import {
  createNote,
  getStudentThread,
  listTrainerChats,
  listTrainerNotesFor,
} from "@/modules/messaging/service";
import {
  createTrainerGoal,
  listMyGoals,
  listStudentGoalsForTrainer,
} from "@/modules/goals/service";
import { listMyMeasurements, listStudentMeasurements } from "@/modules/evolution/service";
import {
  exportStudentCsv,
  exportStudentPdf,
  exportTrainerStudentsCsv,
} from "@/modules/reports/service";
import { getStudentDashboard, getTrainerDashboard } from "@/modules/dashboard/service";
import { getTrainerReviews } from "@/modules/reviews/service";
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

const anonymous: Actor = { kind: "anonymous" };

describe("visitante sem sessão (AGENTS §7)", () => {
  it("nenhuma área com dados pessoais responde sem autenticação", async () => {
    const trainer = await trainerOf(ctx, "treina");
    await expectError(listMyGoals(ctx.deps, anonymous), "UNAUTHENTICATED");
    await expectError(listMyMeasurements(ctx.deps, anonymous), "UNAUTHENTICATED");
    await expectError(getStudentDashboard(ctx.deps, anonymous), "UNAUTHENTICATED");
    await expectError(getTrainerDashboard(ctx.deps, anonymous), "UNAUTHENTICATED");
    await expectError(getTrainerReviews(ctx.deps, anonymous, trainer.id), "UNAUTHENTICATED");
    await expectError(exportStudentCsv(ctx.deps, anonymous, "workouts"), "UNAUTHENTICATED");
    await expectError(exportStudentPdf(ctx.deps, anonymous), "UNAUTHENTICATED");
  });
});

describe("isolamento entre usuários (REQUISITOS §18)", () => {
  it("personal sem vínculo não lê metas, medidas, observações, conversas nem exportações do aluno", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    const stranger = await trainerOf(ctx, "estranho");
    await link(ctx, trainer, student);
    await createTrainerGoal(ctx.deps, trainer.actor, {
      studentId: student.id,
      name: "Meta",
      description: null,
      startDate: "2026-12-01",
      dueDate: "2027-01-01",
      responsible: "student",
    });
    await createNote(ctx.deps, trainer.actor, student.id, {
      kind: "observation",
      visibility: "student",
      body: "Segredo",
    });

    await expectError(
      listStudentGoalsForTrainer(ctx.deps, stranger.actor, student.id),
      "NOT_FOUND",
    );
    await expectError(listStudentMeasurements(ctx.deps, stranger.actor, student.id), "NOT_FOUND");
    await expectError(listTrainerNotesFor(ctx.deps, stranger.actor, student.id), "NOT_FOUND");
    await expectError(exportStudentCsv(ctx.deps, stranger.actor, "goals", student.id), "NOT_FOUND");
    await expectError(exportStudentPdf(ctx.deps, stranger.actor, student.id), "NOT_FOUND");
    expect(await listTrainerChats(ctx.deps, stranger.actor)).toEqual([]);
    expect((await getTrainerDashboard(ctx.deps, stranger.actor)).activeStudents).toBe(0);
  });

  it("aluno não lê dados de outro aluno nem acessa áreas do personal", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    const other = await studentOf(ctx, "outro");
    await link(ctx, trainer, student);

    await expectError(exportStudentCsv(ctx.deps, other.actor, "workouts", student.id), "FORBIDDEN");
    await expectError(listTrainerChats(ctx.deps, student.actor), "FORBIDDEN");
    await expectError(exportTrainerStudentsCsv(ctx.deps, student.actor), "FORBIDDEN");
    await expectError(
      createTrainerGoal(ctx.deps, student.actor, {
        studentId: student.id,
        name: "Fake",
        description: null,
        startDate: "2026-12-01",
        dueDate: "2027-01-01",
        responsible: "student",
      }),
      "FORBIDDEN",
    );
    await expectError(
      createNote(ctx.deps, student.actor, student.id, {
        kind: "notice",
        visibility: "student",
        body: "Falso",
      }),
      "FORBIDDEN",
    );
  });

  it("aluno vê o início só com os próprios dados", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    const other = await studentOf(ctx, "outro");
    await link(ctx, trainer, student);
    await link(ctx, trainer, other);
    await createNote(ctx.deps, trainer.actor, other.id, {
      kind: "notice",
      visibility: "student",
      body: "Só para o outro",
    });

    const dashboard = await getStudentDashboard(ctx.deps, student.actor);
    expect(dashboard.notices).toEqual([]);
  });

  it("o histórico de conversa é do par: outro aluno não lê", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    const other = await studentOf(ctx, "outro");
    await link(ctx, trainer, student);
    await expectError(getStudentThread(ctx.deps, other.actor, trainer.id), "NOT_FOUND");
  });
});

describe("trilha de auditoria (ARQUITETURA §5)", () => {
  it("registra bloqueio e exportação sem dados pessoais", async () => {
    const trainer = await trainerOf(ctx, "treina");
    const student = await studentOf(ctx, "aluno");
    await link(ctx, trainer, student);

    await blockStudent(ctx.deps, trainer.actor, student.id);
    await exportStudentCsv(ctx.deps, trainer.actor, "workouts", student.id);

    const rows = await ctx.db.select().from(auditEvents).where(eq(auditEvents.actorId, trainer.id));
    const actions = rows.map((r) => r.action).sort();
    expect(actions).toEqual(["connection.created", "export.generated", "student.blocked"]);

    const serialized = JSON.stringify(rows);
    expect(serialized).not.toContain(student.email);
    expect(serialized).not.toContain(trainer.email);
    expect(serialized).not.toMatch(/cpf|password|senha|token/i);
  });
});
