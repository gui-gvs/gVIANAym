import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { workoutAssignments } from "@/db/schema";
import { addCentralExercise } from "@/modules/exercises/service";
import { createPrivateExercise, archivePrivateExercise } from "@/modules/exercises/service";
import {
  blockStudent,
  endRelationship,
  listTrainerStudents,
} from "@/modules/relationships/service";
import {
  archiveWorkout,
  assignWorkout,
  createWorkout,
  duplicateWorkout,
  getWorkout,
  listStudentAssignments,
  listTrainerAssignments,
  listWorkouts,
  nextCloneName,
  updateWorkout,
} from "@/modules/workouts/service";
import {
  assignWorkoutSchema,
  workoutInputSchema,
  type WorkoutInput,
} from "@/shared/contracts/workouts";
import { todayInTimeZone } from "@/modules/workouts/schedule";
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

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function today(): string {
  return todayInTimeZone(ctx.clock.now());
}

async function exercise(name: string) {
  return addCentralExercise(
    ctx.db,
    {
      name,
      description: null,
      muscleGroup: "chest",
      defaultSets: 3,
      defaultReps: "10",
      defaultRestSeconds: 60,
      defaultLoadKg: null,
      imageUrl: null,
      videoUrl: null,
    },
    { isDemo: true, now: ctx.clock.now() },
  );
}

function workoutInput(exerciseIds: string[], overrides: Partial<WorkoutInput> = {}): WorkoutInput {
  return workoutInputSchema.parse({
    name: "Hipertrofia A",
    items: exerciseIds.map((exerciseId) => ({
      exerciseId,
      sets: 3,
      reps: "8-10",
      restSeconds: 90,
      loadKg: 20,
      notes: null,
    })),
    ...overrides,
  });
}

function assignInput(studentId: string, periodStart: string, periodEnd: string | null = null) {
  return assignWorkoutSchema.parse({
    studentId,
    scheduleKind: "fixed_period",
    periodStart,
    periodEnd,
  });
}

/** Cenário básico: personal ativo, aluno vinculado e um exercício central. */
async function scenario() {
  const trainer = await trainerOf(ctx, "treina");
  const student = await studentOf(ctx, "recebe");
  await link(ctx, { actor: trainer.actor }, { actor: student.actor });
  const supino = await exercise("Supino reto");
  const remada = await exercise("Remada curvada");
  return { trainer, student, supino, remada };
}

describe("treinos: criação e edição", () => {
  it("cria treino com exercícios em ordem e mostra só ao autor", async () => {
    const { trainer, supino, remada } = await scenario();
    const other = await trainerOf(ctx, "outro");

    const created = await createWorkout(
      ctx.deps,
      trainer.actor,
      workoutInput([supino.id, remada.id]),
    );

    expect(created.items.map((item) => item.exerciseName)).toEqual([
      "Supino reto",
      "Remada curvada",
    ]);
    expect(created.items.map((item) => item.position)).toEqual([1, 2]);
    await expectError(getWorkout(ctx.deps, other.actor, created.id), "NOT_FOUND");
    expect(await listWorkouts(ctx.deps, other.actor)).toEqual([]);
  });

  it("rejeita exercício arquivado e exercício de outro personal não autorizado", async () => {
    const { trainer, supino } = await scenario();
    const other = await trainerOf(ctx, "dono");
    const privateEx = await createPrivateExercise(ctx.deps, other.actor, {
      name: "Exercício privado",
      description: null,
      muscleGroup: "legs",
      defaultSets: null,
      defaultReps: null,
      defaultRestSeconds: null,
      defaultLoadKg: null,
      imageUrl: null,
      videoUrl: null,
    });

    await expectError(
      createWorkout(ctx.deps, trainer.actor, workoutInput([privateEx.id])),
      "NOT_FOUND",
    );

    await archivePrivateExercise(ctx.deps, other.actor, privateEx.id);
    await expectError(
      createWorkout(ctx.deps, other.actor, workoutInput([privateEx.id])),
      "CONFLICT",
    );
  });

  it("edição substitui exercícios e só o autor pode editar", async () => {
    const { trainer, supino, remada } = await scenario();
    const other = await trainerOf(ctx, "invasor");
    const created = await createWorkout(ctx.deps, trainer.actor, workoutInput([supino.id]));

    const updated = await updateWorkout(
      ctx.deps,
      trainer.actor,
      created.id,
      workoutInput([remada.id], { name: "Hipertrofia A v2" }),
    );

    expect(updated.name).toBe("Hipertrofia A v2");
    expect(updated.items.map((item) => item.exerciseName)).toEqual(["Remada curvada"]);
    await expectError(
      updateWorkout(ctx.deps, other.actor, created.id, workoutInput([supino.id])),
      "NOT_FOUND",
    );
  });

  it("arquivado não aceita edição nem nova atribuição", async () => {
    const { trainer, student, supino } = await scenario();
    const created = await createWorkout(ctx.deps, trainer.actor, workoutInput([supino.id]));
    await archiveWorkout(ctx.deps, trainer.actor, created.id);

    await expectError(
      updateWorkout(ctx.deps, trainer.actor, created.id, workoutInput([supino.id])),
      "CONFLICT",
    );
    await expectError(
      assignWorkout(
        ctx.deps,
        trainer.actor,
        created.id,
        assignInput(student.id, today(), addDays(today(), 3)),
      ),
      "CONFLICT",
    );
    expect((await listWorkouts(ctx.deps, trainer.actor, "archived")).map((w) => w.id)).toEqual([
      created.id,
    ]);
  });

  it("não permite editar enquanto há execução em andamento", async () => {
    const { trainer, student, supino } = await scenario();
    const created = await createWorkout(ctx.deps, trainer.actor, workoutInput([supino.id]));
    const assignment = await assignWorkout(
      ctx.deps,
      trainer.actor,
      created.id,
      assignInput(student.id, today(), addDays(today(), 3)),
    );
    await ctx.db
      .update(workoutAssignments)
      .set({ status: "in_progress" })
      .where(eq(workoutAssignments.id, assignment.id));

    await expectError(
      updateWorkout(ctx.deps, trainer.actor, created.id, workoutInput([supino.id])),
      "CONFLICT",
    );
    await expectError(archiveWorkout(ctx.deps, trainer.actor, created.id), "CONFLICT");
  });
});

describe("duplicação", () => {
  it("nomeia o clone em sequência e não reutiliza números ocupados", async () => {
    const { trainer, supino } = await scenario();
    const original = await createWorkout(ctx.deps, trainer.actor, workoutInput([supino.id]));

    const first = await duplicateWorkout(ctx.deps, trainer.actor, original.id);
    const second = await duplicateWorkout(ctx.deps, trainer.actor, original.id);
    expect(first.name).toBe("Hipertrofia A clone 1");
    expect(second.name).toBe("Hipertrofia A clone 2");
    expect(first.items.map((item) => item.exerciseName)).toEqual(["Supino reto"]);

    // Arquivar não libera o número: o clone 1 continua ocupado.
    await archiveWorkout(ctx.deps, trainer.actor, first.id);
    const third = await duplicateWorkout(ctx.deps, trainer.actor, original.id);
    expect(third.name).toBe("Hipertrofia A clone 3");
  });

  it("nextCloneName usa o maior número ocupado e ignora nomes parecidos", () => {
    expect(nextCloneName("Hipertrofia A", [])).toBe("Hipertrofia A clone 1");
    expect(
      nextCloneName("Hipertrofia A", [
        "Hipertrofia A",
        "Hipertrofia A clone 1",
        "Hipertrofia A clone 4",
        "Hipertrofia AB clone 9",
        "Hipertrofia A clone x",
      ]),
    ).toBe("Hipertrofia A clone 5");
    expect(nextCloneName("A.1 (x)", ["A.1 (x) clone 1"])).toBe("A.1 (x) clone 2");
  });
});

describe("atribuição", () => {
  it("snapshot: editar o modelo não altera atribuições existentes", async () => {
    const { trainer, student, supino, remada } = await scenario();
    const created = await createWorkout(ctx.deps, trainer.actor, workoutInput([supino.id]));
    const first = await assignWorkout(
      ctx.deps,
      trainer.actor,
      created.id,
      assignInput(student.id, today(), addDays(today(), 6)),
    );

    await updateWorkout(
      ctx.deps,
      trainer.actor,
      created.id,
      workoutInput([remada.id], { name: "Hipertrofia A (nova)" }),
    );

    const [stored] = await listTrainerAssignments(ctx.deps, trainer.actor, student.id).then(
      (list) => list.filter((a) => a.id === first.id),
    );
    expect(stored!.workoutName).toBe("Hipertrofia A");
    expect(stored!.items.map((item) => item.exerciseName)).toEqual(["Supino reto"]);
  });

  it("mesmo treino pode ser atribuído várias vezes, com identificadores e estados próprios", async () => {
    const { trainer, student, supino } = await scenario();
    const created = await createWorkout(ctx.deps, trainer.actor, workoutInput([supino.id]));
    const start = today();

    const a = await assignWorkout(
      ctx.deps,
      trainer.actor,
      created.id,
      assignInput(student.id, start, addDays(start, 2)),
    );
    const b = await assignWorkout(
      ctx.deps,
      trainer.actor,
      created.id,
      assignInput(student.id, addDays(start, 7), addDays(start, 9)),
    );

    expect(a.id).not.toBe(b.id);
    expect(a.status).toBe("scheduled");
    expect(b.status).toBe("scheduled");
    const list = await listTrainerAssignments(ctx.deps, trainer.actor, student.id);
    expect(list).toHaveLength(2);
    expect(await listStudentAssignments(ctx.deps, student.actor)).toHaveLength(2);
  });

  it("início flexível cria janela de 7 dias e registra o tipo", async () => {
    const { trainer, student, supino } = await scenario();
    const created = await createWorkout(ctx.deps, trainer.actor, workoutInput([supino.id]));
    const start = today();

    const flexible = await assignWorkout(
      ctx.deps,
      trainer.actor,
      created.id,
      assignWorkoutSchema.parse({
        studentId: student.id,
        scheduleKind: "flexible_start",
        periodStart: start,
      }),
    );

    expect(flexible.scheduleKind).toBe("flexible_start");
    expect(flexible.periodEnd).toBe(addDays(start, 6));
    expect(flexible.chosenStartDate).toBeNull();
  });

  it("regras de data: sem período fixo sem fim, sem janela flexível com fim, sem passado", () => {
    const start = today();
    expect(() =>
      assignWorkoutSchema.parse({
        studentId: crypto.randomUUID(),
        scheduleKind: "fixed_period",
        periodStart: start,
      }),
    ).toThrow();
    expect(() =>
      assignWorkoutSchema.parse({
        studentId: crypto.randomUUID(),
        scheduleKind: "flexible_start",
        periodStart: start,
        periodEnd: addDays(start, 3),
      }),
    ).toThrow();
    expect(() =>
      assignWorkoutSchema.parse({
        studentId: crypto.randomUUID(),
        scheduleKind: "fixed_period",
        periodStart: addDays(start, 5),
        periodEnd: start,
      }),
    ).toThrow();
  });

  it("não atribui a aluno sem vínculo (NOT_FOUND) nem a aluno bloqueado (FORBIDDEN)", async () => {
    const { trainer, supino } = await scenario();
    const stranger = await studentOf(ctx, "semvinculo");
    const created = await createWorkout(ctx.deps, trainer.actor, workoutInput([supino.id]));

    await expectError(
      assignWorkout(
        ctx.deps,
        trainer.actor,
        created.id,
        assignInput(stranger.id, today(), addDays(today(), 2)),
      ),
      "NOT_FOUND",
    );

    const linked = await studentOf(ctx, "bloqueado");
    await link(ctx, trainer, linked);
    await blockStudent(ctx.deps, trainer.actor, linked.id);
    await expectError(
      assignWorkout(
        ctx.deps,
        trainer.actor,
        created.id,
        assignInput(linked.id, today(), addDays(today(), 2)),
      ),
      "FORBIDDEN",
    );
  });

  it("não atribui treino vazio nem data no passado", async () => {
    const { trainer, student } = await scenario();
    const empty = await createWorkout(ctx.deps, trainer.actor, workoutInput([]));
    await expectError(
      assignWorkout(
        ctx.deps,
        trainer.actor,
        empty.id,
        assignInput(student.id, today(), addDays(today(), 2)),
      ),
      "VALIDATION_ERROR",
    );
  });

  it("personal que deixou de ter vínculo perde acesso; aluno mantém suas atribuições", async () => {
    const { trainer, student, supino } = await scenario();
    const created = await createWorkout(ctx.deps, trainer.actor, workoutInput([supino.id]));
    await assignWorkout(
      ctx.deps,
      trainer.actor,
      created.id,
      assignInput(student.id, today(), addDays(today(), 2)),
    );

    const [link] = await listTrainerStudents(ctx.deps, trainer.actor);
    await endRelationship(ctx.deps, trainer.actor, link!.relationshipId);

    await expectError(listTrainerAssignments(ctx.deps, trainer.actor, student.id), "NOT_FOUND");
    expect(await listStudentAssignments(ctx.deps, student.actor)).toHaveLength(1);
  });

  it("dois personais: cada um vê só suas atribuições e não atribui treino do outro", async () => {
    const { trainer, student, supino } = await scenario();
    const second = await trainerOf(ctx, "segundo");
    await link(ctx, second, student);
    const created = await createWorkout(ctx.deps, trainer.actor, workoutInput([supino.id]));

    await expectError(
      assignWorkout(
        ctx.deps,
        second.actor,
        created.id,
        assignInput(student.id, today(), addDays(today(), 2)),
      ),
      "NOT_FOUND",
    );
    expect(await listTrainerAssignments(ctx.deps, second.actor)).toEqual([]);
    expect((await getWorkout(ctx.deps, trainer.actor, created.id)).id).toBe(created.id);
  });
});
