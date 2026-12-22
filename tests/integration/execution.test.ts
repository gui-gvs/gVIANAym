import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addCentralExercise } from "@/modules/exercises/service";
import {
  assignWorkout,
  createWorkout,
  listStudentAssignments,
  listTrainerAssignments,
  updateWorkout,
} from "@/modules/workouts/service";
import {
  chooseStartDate,
  finishExecution,
  pauseExecution,
  reopenAssignment,
  resumeExecution,
  saveExecutionLoads,
  startExecution,
} from "@/modules/workouts/execution";
import { todayInTimeZone } from "@/modules/workouts/schedule";
import {
  assignWorkoutSchema,
  workoutInputSchema,
  type AssignmentView,
} from "@/shared/contracts/workouts";
import { createTestContext, resetDatabase, type TestContext } from "./helpers";
import { link, studentOf, trainerOf } from "./people";

const START_ISO = "2026-12-21T12:00:00.000Z"; // 09:00 em Brasília

let ctx: TestContext;

beforeAll(() => {
  ctx = createTestContext();
});

afterAll(async () => {
  await ctx.db.$client.end();
});

beforeEach(async () => {
  await resetDatabase(ctx.db);
  ctx.clock.set(START_ISO);
});

const MINUTE = 60_000;

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function expectError(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code });
}

/** Cenário: personal com aluno vinculado, treino com dois exercícios. */
async function scenario() {
  const trainer = await trainerOf(ctx, "exec");
  const student = await studentOf(ctx, "exec");
  await link(ctx, trainer, student);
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
      name: "Pernas A",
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
  return { trainer, student, workout };
}

async function assign(
  s: Awaited<ReturnType<typeof scenario>>,
  input: Partial<{
    scheduleKind: "fixed_period" | "flexible_start";
    periodStart: string;
    periodEnd: string | null;
  }>,
): Promise<AssignmentView> {
  const today = todayInTimeZone(ctx.clock.now());
  return assignWorkout(
    ctx.deps,
    s.trainer.actor,
    s.workout.id,
    assignWorkoutSchema.parse({
      studentId: s.student.id,
      scheduleKind: input.scheduleKind ?? "fixed_period",
      periodStart: input.periodStart ?? today,
      periodEnd: input.periodEnd === undefined ? addDays(today, 2) : input.periodEnd,
    }),
  );
}

describe("execução do treino", () => {
  it("cronômetro no servidor: pausa congela o tempo e finalizar grava a duração efetiva", async () => {
    const s = await scenario();
    const a = await assign(s, {});

    await startExecution(ctx.deps, s.student.actor, a.id);
    ctx.clock.advance(60_000);
    await pauseExecution(ctx.deps, s.student.actor, a.id);
    ctx.clock.advance(5 * MINUTE); // pausado: não conta
    await resumeExecution(ctx.deps, s.student.actor, a.id);
    ctx.clock.advance(2 * MINUTE);
    const done = await finishExecution(ctx.deps, s.student.actor, a.id);

    expect(done.status).toBe("completed");
    expect(done.execution).toMatchObject({ status: "finished", elapsedSeconds: 180 });
  });

  it("finalizar estando pausado não conta a pausa em aberto", async () => {
    const s = await scenario();
    const a = await assign(s, {});
    await startExecution(ctx.deps, s.student.actor, a.id);
    ctx.clock.advance(MINUTE);
    await pauseExecution(ctx.deps, s.student.actor, a.id);
    ctx.clock.advance(10 * MINUTE);
    const done = await finishExecution(ctx.deps, s.student.actor, a.id);
    expect(done.execution?.elapsedSeconds).toBe(60);
  });

  it("personal não vê a execução enquanto o aluno treina; vê o registro depois", async () => {
    const s = await scenario();
    const a = await assign(s, {});
    await startExecution(ctx.deps, s.student.actor, a.id);
    ctx.clock.advance(MINUTE);

    const [during] = await listTrainerAssignments(ctx.deps, s.trainer.actor, s.student.id);
    expect(during!.displayStatus).toBe("in_progress");
    expect(during!.execution).toBeNull();

    await finishExecution(ctx.deps, s.student.actor, a.id);
    const [after] = await listTrainerAssignments(ctx.deps, s.trainer.actor, s.student.id);
    expect(after!.execution).not.toBeNull();
  });

  it("o personal não pode alterar o treino enquanto ele estiver em execução", async () => {
    const s = await scenario();
    const a = await assign(s, {});
    await startExecution(ctx.deps, s.student.actor, a.id);
    await expectError(
      updateWorkout(
        ctx.deps,
        s.trainer.actor,
        s.workout.id,
        workoutInputSchema.parse({ name: "Pernas B", items: [] }),
      ),
      "CONFLICT",
    );
  });

  it("não inicia antes da data programada", async () => {
    const s = await scenario();
    const tomorrow = addDays(todayInTimeZone(ctx.clock.now()), 1);
    const a = await assign(s, { periodStart: tomorrow, periodEnd: addDays(tomorrow, 2) });
    await expectError(startExecution(ctx.deps, s.student.actor, a.id), "CONFLICT");
  });

  it("cargas gerais e por série; atualiza a mesma linha; respeita número de séries", async () => {
    const s = await scenario();
    const a = await assign(s, {});
    const itemId = a.items[0]!.id;
    await startExecution(ctx.deps, s.student.actor, a.id);

    await saveExecutionLoads(ctx.deps, s.student.actor, a.id, [
      { itemId, setNumber: 0, loadKg: 40 },
    ]);
    const updated = await saveExecutionLoads(ctx.deps, s.student.actor, a.id, [
      { itemId, setNumber: 1, loadKg: 42.5 },
      { itemId, setNumber: 0, loadKg: 41 },
    ]);
    expect(updated.execution?.loads).toHaveLength(2);
    expect(updated.execution?.loads.find((l) => l.setNumber === 0)?.loadKg).toBe(41);

    await expectError(
      saveExecutionLoads(ctx.deps, s.student.actor, a.id, [{ itemId, setNumber: 4, loadKg: 10 }]),
      "VALIDATION_ERROR",
    );
    await expectError(
      saveExecutionLoads(ctx.deps, s.student.actor, a.id, [
        { itemId: "00000000-0000-4000-8000-000000000000", setNumber: 0, loadKg: 10 },
      ]),
      "VALIDATION_ERROR",
    );
  });

  it("série concluída persiste; escrita sem o campo não a desmarca; false desmarca", async () => {
    const s = await scenario();
    const a = await assign(s, {});
    const itemId = a.items[0]!.id;
    await startExecution(ctx.deps, s.student.actor, a.id);

    const done = await saveExecutionLoads(ctx.deps, s.student.actor, a.id, [
      { itemId, setNumber: 2, loadKg: 40, completed: true },
    ]);
    expect(done.execution?.loads.find((l) => l.setNumber === 2)?.completed).toBe(true);

    const keptByLoadOnly = await saveExecutionLoads(ctx.deps, s.student.actor, a.id, [
      { itemId, setNumber: 2, loadKg: 42 },
    ]);
    const kept = keptByLoadOnly.execution?.loads.find((l) => l.setNumber === 2);
    expect(kept).toMatchObject({ loadKg: 42, completed: true });

    const undone = await saveExecutionLoads(ctx.deps, s.student.actor, a.id, [
      { itemId, setNumber: 2, loadKg: 42, completed: false },
    ]);
    expect(undone.execution?.loads.find((l) => l.setNumber === 2)?.completed).toBe(false);
  });

  it("após finalizar, não aceita novas cargas nem nova execução", async () => {
    const s = await scenario();
    const a = await assign(s, {});
    const itemId = a.items[0]!.id;
    await startExecution(ctx.deps, s.student.actor, a.id);
    await finishExecution(ctx.deps, s.student.actor, a.id);

    await expectError(
      saveExecutionLoads(ctx.deps, s.student.actor, a.id, [{ itemId, setNumber: 0, loadKg: 10 }]),
      "CONFLICT",
    );
    await expectError(startExecution(ctx.deps, s.student.actor, a.id), "CONFLICT");
    await expectError(finishExecution(ctx.deps, s.student.actor, a.id), "CONFLICT");
  });

  it("aluno não mexe na atribuição de outro aluno", async () => {
    const s = await scenario();
    const intruder = await studentOf(ctx, "intruso");
    const a = await assign(s, {});
    await expectError(startExecution(ctx.deps, intruder.actor, a.id), "NOT_FOUND");
    await expectError(pauseExecution(ctx.deps, intruder.actor, a.id), "NOT_FOUND");
  });
});

describe("não realizado e reabertura", () => {
  it("passa para não realizado no dia seguinte à data programada e não pode ser iniciado", async () => {
    const s = await scenario();
    const a = await assign(s, {});
    ctx.clock.advance(4 * 24 * 60 * MINUTE);

    const [row] = await listStudentAssignments(ctx.deps, s.student.actor);
    expect(row!.status).toBe("not_done");
    expect(row!.displayStatus).toBe("not_done");
    await expectError(startExecution(ctx.deps, s.student.actor, a.id), "CONFLICT");
  });

  it("só o personal reabre; ao reabrir, o treino volta a ser programado com nova data final", async () => {
    const s = await scenario();
    const intruderTrainer = await trainerOf(ctx, "outrop");
    const a = await assign(s, {});
    ctx.clock.advance(4 * 24 * 60 * MINUTE);
    await listStudentAssignments(ctx.deps, s.student.actor); // dispara a transição

    await expectError(
      reopenAssignment(
        ctx.deps,
        intruderTrainer.actor,
        a.id,
        addDays(todayInTimeZone(ctx.clock.now()), 2),
      ),
      "NOT_FOUND",
    );
    await expectError(
      reopenAssignment(
        ctx.deps,
        s.student.actor,
        a.id,
        addDays(todayInTimeZone(ctx.clock.now()), 2),
      ),
      "FORBIDDEN",
    );

    const today = todayInTimeZone(ctx.clock.now());
    const reopened = await reopenAssignment(ctx.deps, s.trainer.actor, a.id, addDays(today, 2));
    expect(reopened.status).toBe("scheduled");
    expect(reopened.displayStatus).toBe("pending");
    expect(reopened.dueOn).toBe(addDays(today, 2));
    await startExecution(ctx.deps, s.student.actor, a.id);
  });

  it("reabrir exige data final futura e só vale para treino não realizado", async () => {
    const s = await scenario();
    const a = await assign(s, {});
    const today = todayInTimeZone(ctx.clock.now());
    await expectError(
      reopenAssignment(ctx.deps, s.trainer.actor, a.id, addDays(today, 1)),
      "CONFLICT",
    );
    ctx.clock.advance(4 * 24 * 60 * MINUTE);
    await listStudentAssignments(ctx.deps, s.student.actor);
    const later = todayInTimeZone(ctx.clock.now());
    await expectError(
      reopenAssignment(ctx.deps, s.trainer.actor, a.id, addDays(later, -1)),
      "VALIDATION_ERROR",
    );
  });
});

describe("início flexível", () => {
  it("aluno escolhe o dia uma vez, dentro da janela; antes desse dia não inicia", async () => {
    const s = await scenario();
    const today = todayInTimeZone(ctx.clock.now());
    const a = await assign(s, { scheduleKind: "flexible_start", periodEnd: null });
    expect(a.displayStatus).toBe("awaiting_start_choice");
    expect(a.dueOn).toBe(addDays(today, 6));

    await expectError(
      chooseStartDate(ctx.deps, s.student.actor, a.id, addDays(today, 7)),
      "CONFLICT",
    );
    await expectError(
      chooseStartDate(ctx.deps, s.student.actor, a.id, addDays(today, -1)),
      "CONFLICT",
    );

    const chosen = await chooseStartDate(ctx.deps, s.student.actor, a.id, addDays(today, 3));
    expect(chosen.chosenStartDate).toBe(addDays(today, 3));
    expect(chosen.displayStatus).toBe("scheduled");
    await expectError(
      chooseStartDate(ctx.deps, s.student.actor, a.id, addDays(today, 4)),
      "CONFLICT",
    );
    await expectError(startExecution(ctx.deps, s.student.actor, a.id), "CONFLICT");

    ctx.clock.advance(3 * 24 * 60 * MINUTE);
    const started = await startExecution(ctx.deps, s.student.actor, a.id);
    expect(started.displayStatus).toBe("in_progress");
  });
});
