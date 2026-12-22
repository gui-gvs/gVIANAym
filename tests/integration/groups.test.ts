import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { workoutAssignments } from "@/db/schema";
import { addCentralExercise } from "@/modules/exercises/service";
import {
  addMember,
  archiveGroup,
  createGroup,
  getTrainerGroup,
  leaveGroup,
  listGroupAnnouncements,
  listStudentGroups,
  postAnnouncement,
  removeMember,
  setNotifyForStudent,
  updateGroup,
} from "@/modules/groups/service";
import {
  blockStudent,
  endRelationship,
  listTrainerStudents,
} from "@/modules/relationships/service";
import { assignWorkoutToClass, assignWorkoutToGroup } from "@/modules/workouts/batches";
import {
  createWorkout,
  listStudentAssignments,
  listTrainerAssignments,
} from "@/modules/workouts/service";
import {
  classAssignSchema,
  assignGroupSchema,
  workoutInputSchema,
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

async function workoutOf(trainer: { actor: import("@/authorization/actor").Actor }) {
  const exercise = await addCentralExercise(
    ctx.db,
    {
      name: "Remada baixa",
      description: null,
      muscleGroup: "back",
      defaultSets: 3,
      defaultReps: "10",
      defaultRestSeconds: 60,
      defaultLoadKg: null,
      imageUrl: null,
      videoUrl: null,
    },
    { isDemo: true, now: ctx.clock.now() },
  );
  const second = await addCentralExercise(
    ctx.db,
    {
      name: "Rosca alternada",
      description: null,
      muscleGroup: "biceps",
      defaultSets: 3,
      defaultReps: "12",
      defaultRestSeconds: 45,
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
      name: "Costas e braços",
      items: [
        {
          exerciseId: exercise.id,
          sets: 3,
          reps: "10",
          restSeconds: 60,
          loadKg: null,
          notes: null,
        },
        { exerciseId: second.id, sets: 3, reps: "12", restSeconds: 45, loadKg: null, notes: null },
      ],
    }),
  );
  return { workout, exercise, second };
}

const today = () => todayInTimeZone(ctx.clock.now());

describe("grupos", () => {
  it("só o personal autor vê e gerencia o grupo", async () => {
    const owner = await trainerOf(ctx, "dono");
    const other = await trainerOf(ctx, "outro");
    const group = await createGroup(ctx.deps, owner.actor, {
      name: "Turma manhã",
      description: null,
    });

    await expectError(getTrainerGroup(ctx.deps, other.actor, group.id), "NOT_FOUND");
    await expectError(
      updateGroup(ctx.deps, other.actor, group.id, { name: "Invasão", description: null }),
      "NOT_FOUND",
    );
    await expectError(postAnnouncement(ctx.deps, other.actor, group.id, "oi"), "NOT_FOUND");
  });

  it("membro precisa de vínculo ativo e não pode estar bloqueado", async () => {
    const trainer = await trainerOf(ctx, "grupo");
    const linked = await studentOf(ctx, "vinculado");
    const stranger = await studentOf(ctx, "estranho");
    await link(ctx, trainer, linked);
    const group = await createGroup(ctx.deps, trainer.actor, { name: "Turma", description: null });

    await expectError(addMember(ctx.deps, trainer.actor, group.id, stranger.id), "NOT_FOUND");

    await blockStudent(ctx.deps, trainer.actor, linked.id);
    await expectError(addMember(ctx.deps, trainer.actor, group.id, linked.id), "FORBIDDEN");
  });

  it("sem duplicar participação; remover tira o acesso aos comunicados", async () => {
    const trainer = await trainerOf(ctx, "remove");
    const student = await studentOf(ctx, "membro");
    await link(ctx, trainer, student);
    const group = await createGroup(ctx.deps, trainer.actor, { name: "Turma", description: null });

    await addMember(ctx.deps, trainer.actor, group.id, student.id);
    await expectError(addMember(ctx.deps, trainer.actor, group.id, student.id), "CONFLICT");

    await postAnnouncement(ctx.deps, trainer.actor, group.id, "Aula cancelada");
    expect(await listGroupAnnouncements(ctx.deps, student.actor, group.id)).toHaveLength(1);

    await removeMember(ctx.deps, trainer.actor, group.id, student.id);
    await expectError(listGroupAnnouncements(ctx.deps, student.actor, group.id), "NOT_FOUND");
    await expectError(removeMember(ctx.deps, trainer.actor, group.id, student.id), "NOT_FOUND");
  });

  it("aluno sai do grupo e continua vendo só os próprios grupos", async () => {
    const trainer = await trainerOf(ctx, "sai");
    const student = await studentOf(ctx, "saiu");
    const other = await studentOf(ctx, "outroaluno");
    await link(ctx, trainer, student);
    await link(ctx, trainer, other);
    const group = await createGroup(ctx.deps, trainer.actor, { name: "Turma", description: null });
    await addMember(ctx.deps, trainer.actor, group.id, student.id);
    await addMember(ctx.deps, trainer.actor, group.id, other.id);

    await leaveGroup(ctx.deps, student.actor, group.id);

    expect(await listStudentGroups(ctx.deps, student.actor)).toHaveLength(0);
    const detail = await getTrainerGroup(ctx.deps, trainer.actor, group.id);
    expect(detail.members.map((m) => m.studentId)).toEqual([other.id]);
    await expectError(leaveGroup(ctx.deps, student.actor, group.id), "NOT_FOUND");
  });

  it("encerrar o vínculo tira o aluno do grupo do personal", async () => {
    const trainer = await trainerOf(ctx, "encerra");
    const student = await studentOf(ctx, "encerrado");
    await link(ctx, trainer, student);
    const group = await createGroup(ctx.deps, trainer.actor, { name: "Turma", description: null });
    await addMember(ctx.deps, trainer.actor, group.id, student.id);

    const [row] = await listTrainerStudents(ctx.deps, trainer.actor);
    await endRelationship(ctx.deps, student.actor, row!.relationshipId);

    expect((await getTrainerGroup(ctx.deps, trainer.actor, group.id)).members).toEqual([]);
    expect(await listStudentGroups(ctx.deps, student.actor)).toHaveLength(0);
  });

  it("comunicado: membros leem; a preferência de notificação não oculta", async () => {
    const trainer = await trainerOf(ctx, "avisa");
    const student = await studentOf(ctx, "le");
    await link(ctx, trainer, student);
    const group = await createGroup(ctx.deps, trainer.actor, { name: "Turma", description: null });
    await addMember(ctx.deps, trainer.actor, group.id, student.id);
    await postAnnouncement(ctx.deps, trainer.actor, group.id, "Trazer a garrafa d'água");

    await setNotifyForStudent(ctx.deps, student.actor, group.id, false);
    const [groupView] = await listStudentGroups(ctx.deps, student.actor);
    expect(groupView!.notifyAnnouncements).toBe(false);
    const announcements = await listGroupAnnouncements(ctx.deps, student.actor, group.id);
    expect(announcements[0]!.body).toBe("Trazer a garrafa d'água");
  });

  it("grupo arquivado não recebe membros nem comunicados", async () => {
    const trainer = await trainerOf(ctx, "arquiva");
    const student = await studentOf(ctx, "tarde");
    await link(ctx, trainer, student);
    const group = await createGroup(ctx.deps, trainer.actor, { name: "Turma", description: null });
    await archiveGroup(ctx.deps, trainer.actor, group.id);

    await expectError(addMember(ctx.deps, trainer.actor, group.id, student.id), "CONFLICT");
    await expectError(postAnnouncement(ctx.deps, trainer.actor, group.id, "x"), "CONFLICT");
  });
});

describe("atribuição a grupo e aula", () => {
  it("atribui a cada membro elegível, com registros individuais e um lote; pula bloqueados", async () => {
    const trainer = await trainerOf(ctx, "lote");
    const ana = await studentOf(ctx, "ana");
    const bruno = await studentOf(ctx, "bruno");
    await link(ctx, trainer, ana);
    await link(ctx, trainer, bruno);
    const { workout } = await workoutOf(trainer);
    const group = await createGroup(ctx.deps, trainer.actor, {
      name: "Turma tarde",
      description: null,
    });
    await addMember(ctx.deps, trainer.actor, group.id, ana.id);
    await addMember(ctx.deps, trainer.actor, group.id, bruno.id);
    await blockStudent(ctx.deps, trainer.actor, bruno.id);

    const schedule = assignGroupSchema.parse({
      scheduleKind: "fixed_period",
      periodStart: today(),
      periodEnd: addDays(today(), 5),
    });
    const result = await assignWorkoutToGroup(
      ctx.deps,
      trainer.actor,
      workout.id,
      group.id,
      schedule,
    );

    expect(result.assigned.map((a) => a.studentId)).toEqual([ana.id]);
    expect(result.skipped.map((s) => s.studentId)).toEqual([bruno.id]);
    const rows = await ctx.db
      .select()
      .from(workoutAssignments)
      .where(eq(workoutAssignments.studentId, ana.id));
    expect(rows[0]!.batchId).toBe(result.batchId);
  });

  it("aula: exercícios personalizados por aluno e sem misturar registros", async () => {
    const trainer = await trainerOf(ctx, "aula");
    const ana = await studentOf(ctx, "aluna");
    const bruno = await studentOf(ctx, "aluno");
    await link(ctx, trainer, ana);
    await link(ctx, trainer, bruno);
    const { workout, exercise } = await workoutOf(trainer);

    const input = classAssignSchema.parse({
      title: "Aula de terça",
      studentIds: [ana.id, bruno.id],
      scheduleKind: "fixed_period",
      periodStart: today(),
      periodEnd: addDays(today(), 3),
      overrides: [
        {
          studentId: bruno.id,
          items: [
            {
              exerciseId: exercise.id,
              sets: 4,
              reps: "8",
              restSeconds: 90,
              loadKg: 30,
              notes: "Mais carga",
            },
          ],
        },
      ],
    });
    const result = await assignWorkoutToClass(ctx.deps, trainer.actor, workout.id, input);

    const anaView = result.assigned.find((a) => a.studentId === ana.id)!;
    const brunoView = result.assigned.find((a) => a.studentId === bruno.id)!;
    expect(anaView.items).toHaveLength(2);
    expect(brunoView.items).toHaveLength(1);
    expect(brunoView.items[0]).toMatchObject({ sets: 4, loadKg: 30 });
    expect(anaView.id).not.toBe(brunoView.id);

    // Cada aluno vê só a sua atribuição.
    expect((await listStudentAssignments(ctx.deps, ana.actor)).map((a) => a.id)).toEqual([
      anaView.id,
    ]);
    expect(await listTrainerAssignments(ctx.deps, trainer.actor, bruno.id)).toHaveLength(1);
  });

  it("aula com um aluno inelegível não cria nada (tudo ou nada)", async () => {
    const trainer = await trainerOf(ctx, "tudo");
    const ana = await studentOf(ctx, "ok");
    const stranger = await studentOf(ctx, "semlink");
    await link(ctx, trainer, ana);
    const { workout } = await workoutOf(trainer);

    const input = classAssignSchema.parse({
      title: "Aula",
      studentIds: [ana.id, stranger.id],
      scheduleKind: "fixed_period",
      periodStart: today(),
      periodEnd: addDays(today(), 3),
    });
    await expectError(
      assignWorkoutToClass(ctx.deps, trainer.actor, workout.id, input),
      "NOT_FOUND",
    );
    expect(await listStudentAssignments(ctx.deps, ana.actor)).toHaveLength(0);
  });

  it("exercício personalizado só para aluno da aula", () => {
    expect(() =>
      classAssignSchema.parse({
        title: "Aula",
        studentIds: [crypto.randomUUID()],
        scheduleKind: "fixed_period",
        periodStart: "2026-12-22",
        periodEnd: "2026-12-25",
        overrides: [
          {
            studentId: crypto.randomUUID(),
            items: [
              {
                exerciseId: crypto.randomUUID(),
                sets: 2,
                reps: null,
                restSeconds: 30,
                loadKg: null,
                notes: null,
              },
            ],
          },
        ],
      }),
    ).toThrow();
  });
});
