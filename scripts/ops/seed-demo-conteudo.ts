/**
 * Conteúdo de demonstração (AGENTS §9): treinos, medidas, metas, grupo,
 * conversa, anotação e avaliação, criados pelos próprios serviços do sistema,
 * para que as telas mostrem dados reais. Rode depois de `npm run seed:demo` e
 * `npm run ops:biblioteca-central`.
 *
 *   npm run seed:demo-conteudo
 *
 * É idempotente no sentido simples: não roda se o personal de demonstração já
 * tiver treinos. Os nomes são fictícios e o conteúdo está marcado como demonstração.
 */
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { exercises, users, workoutAssignments, workouts } from "@/db/schema";
import { getServerEnv } from "@/shared/config/env";
import type { AppDeps } from "@/shared/deps";
import { MemoryMailer } from "@/shared/email/mailer";
import { systemClock } from "@/shared/time/clock";
import { deriveSecurityKeys } from "@/shared/security/keys";
import { createWorkout, assignWorkout } from "@/modules/workouts/service";
import { workoutInputSchema, assignWorkoutSchema } from "@/shared/contracts/workouts";
import { createMeasurement } from "@/modules/evolution/service";
import { createPersonalGoal, createTrainerGoal, updateGoal } from "@/modules/goals/service";
import { createGroup, addMember, postAnnouncement } from "@/modules/groups/service";
import { sendTrainerMessage, sendStudentMessage, createNote } from "@/modules/messaging/service";
import { createReview } from "@/modules/reviews/service";
import { todayInTimeZone } from "@/modules/workouts/schedule";
import type { Actor } from "@/authorization/actor";

const DEMO_DOMAIN = "example.test";
const trainerUsername = "guilherme.viana";

function shiftDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function userIdOf(deps: AppDeps, username: string): Promise<string> {
  const [row] = await deps.db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, `${username}@${DEMO_DOMAIN}`));
  if (!row) throw new Error(`conta de demonstração ausente: ${username}`);
  return row.id;
}

async function exerciseIds(deps: AppDeps, names: string[]): Promise<Map<string, string>> {
  const rows = await deps.db
    .select({ id: exercises.id, name: exercises.name })
    .from(exercises)
    .where(and(inArray(exercises.name, names), eq(exercises.scope, "central")));
  return new Map(rows.map((r) => [r.name, r.id]));
}

async function main(): Promise<void> {
  const env = getServerEnv();
  const db = getDb();
  const deps: AppDeps = {
    db,
    mailer: new MemoryMailer(),
    keys: deriveSecurityKeys(env.APP_SECRET),
    clock: systemClock,
    sessionTtlDays: env.SESSION_TTL_DAYS,
    demoMailbox: false,
  };

  const trainerId = await userIdOf(deps, trainerUsername);
  const trainer: Actor = { kind: "user", userId: trainerId };
  // Retomável: treinos já criados (pelo nome) são reaproveitados e atribuições existentes não são repetidas.
  const existingWorkouts = await db
    .select({ id: workouts.id, name: workouts.name })
    .from(workouts)
    .where(eq(workouts.trainerId, trainerId));
  const byName = new Map(existingWorkouts.map((w) => [w.name, w.id]));

  const students = {
    marina: await userIdOf(deps, "marina.alves"),
    bruno: await userIdOf(deps, "bruno.sato"),
    larissa: await userIdOf(deps, "larissa.nunes"),
    diego: await userIdOf(deps, "diego.ferraz"),
    helena: await userIdOf(deps, "helena.prado"),
  };
  const actorOf = (id: string): Actor => ({ kind: "user", userId: id });

  const ids = await exerciseIds(deps, [
    "Supino reto com barra",
    "Crucifixo com halteres",
    "Tríceps na polia",
    "Remada curvada",
    "Puxada frontal",
    "Rosca direta",
    "Agachamento livre",
    "Levantamento terra",
    "Afundo caminhando",
    "Prancha isométrica",
  ]);
  const pick = (name: string) => {
    const id = ids.get(name);
    if (!id) throw new Error(`exercício central ausente: ${name}`);
    return id;
  };
  const item = (name: string, sets: number, reps: string, rest: number) => ({
    exerciseId: pick(name),
    sets,
    reps,
    restSeconds: rest,
    loadKg: null,
    notes: null,
  });

  const today = todayInTimeZone(deps.clock());
  const workoutDefs = [
    {
      name: "Treino A · Peito e tríceps",
      items: [
        item("Supino reto com barra", 4, "8-10", 90),
        item("Crucifixo com halteres", 3, "12", 60),
        item("Tríceps na polia", 3, "12", 45),
      ],
    },
    {
      name: "Treino B · Costas e bíceps",
      items: [
        item("Remada curvada", 4, "8-10", 90),
        item("Puxada frontal", 3, "10-12", 60),
        item("Rosca direta", 3, "12", 45),
      ],
    },
    {
      name: "Treino C · Pernas e core",
      items: [
        item("Agachamento livre", 4, "8", 120),
        item("Levantamento terra", 3, "6-8", 120),
        item("Afundo caminhando", 3, "10", 60),
        item("Prancha isométrica", 3, "40 s", 30),
      ],
    },
  ];

  const created: Record<string, string> = {};
  for (const def of workoutDefs) {
    const reused = byName.get(def.name);
    if (reused) {
      created[def.name] = reused;
      continue;
    }
    const w = await createWorkout(
      deps,
      trainer,
      workoutInputSchema.parse({
        name: def.name,
        description: "Treino de demonstração.",
        items: def.items,
      }),
    );
    created[def.name] = w.id;
  }
  const [a, b, c] = workoutDefs.map((d) => created[d.name]!);

  const assign = async (workoutId: string, studentId: string, start: string) => {
    const [already] = await db
      .select({ id: workoutAssignments.id })
      .from(workoutAssignments)
      .where(
        and(
          eq(workoutAssignments.workoutId, workoutId),
          eq(workoutAssignments.studentId, studentId),
        ),
      )
      .limit(1);
    if (already) return already;
    return assignWorkout(
      deps,
      trainer,
      workoutId,
      assignWorkoutSchema.parse({
        studentId,
        scheduleKind: "fixed_period",
        periodStart: start,
        periodEnd: shiftDays(start, 6),
      }),
    );
  };

  await assign(a!, students.marina, today);
  await assign(b!, students.marina, shiftDays(today, 1));
  await assign(a!, students.bruno, today);
  await assign(c!, students.larissa, today);
  await assign(b!, students.diego, shiftDays(today, 2));

  // Medidas de evolução (registradas pelos próprios alunos).
  const series: Array<[string, number[]]> = [
    ["marina", [68.4, 67.9, 67.2, 66.8]],
    ["bruno", [84.1, 83.5, 83.0]],
  ];
  for (const [key, weights] of series) {
    for (const [i, weight] of weights.entries()) {
      await createMeasurement(deps, actorOf(students[key as "marina" | "bruno"]), {
        recordedOn: shiftDays(today, -7 * (weights.length - i)),
        weightKg: weight,
        waistCm: 80 - i,
      });
    }
  }

  // Metas: uma do personal, uma pessoal compartilhada.
  await createTrainerGoal(deps, trainer, {
    studentId: students.marina,
    name: "Completar 12 semanas de treino",
    description: "Frequência semanal de três treinos.",
    startDate: shiftDays(today, -14),
    dueDate: shiftDays(today, 70),
    responsible: "student",
  });
  const personal = await createPersonalGoal(deps, actorOf(students.marina), {
    name: "Correr 5 km sem parar",
    description: null,
    startDate: shiftDays(today, -30),
    dueDate: shiftDays(today, 60),
    sharedWithTrainers: true,
  });
  await updateGoal(deps, actorOf(students.marina), personal.id, { progress: 45 });

  // Grupo e comunicado.
  const group = await createGroup(deps, trainer, {
    name: "Turma das manhãs (demonstração)",
    description: "Alunos de demonstração.",
  });
  for (const key of ["marina", "bruno", "larissa"] as const)
    await addMember(deps, trainer, group.id, students[key]);
  await postAnnouncement(
    deps,
    trainer,
    group.id,
    "Terça tem treino de pernas. Chegue dez minutos antes para o aquecimento.",
  );

  // Conversa e anotações.
  await sendTrainerMessage(
    deps,
    trainer,
    students.marina,
    "Oi, Marina! Como foi o treino de ontem?",
  );
  await sendStudentMessage(
    deps,
    actorOf(students.marina),
    trainerId,
    "Foi puxado, mas deu tudo certo.",
  );
  await sendTrainerMessage(
    deps,
    trainer,
    students.marina,
    "Ótimo. Mantenha a carga e observe a postura na remada.",
  );
  await createNote(deps, trainer, students.marina, {
    kind: "notice",
    visibility: "student",
    body: "Aumente a carga do supino em 2 kg na próxima semana, se a execução estiver boa.",
  });
  await createNote(deps, trainer, students.marina, {
    kind: "observation",
    visibility: "private",
    body: "Relata dor leve no ombro direito. Acompanhar.",
  });

  // Avaliação de demonstração.
  await createReview(deps, actorOf(students.marina), trainerId, {
    rating: 5,
    comment: "Acompanhamento atencioso e treinos bem organizados.",
  });

  console.log(
    "Conteúdo de demonstração criado: treinos, atribuições, medidas, metas, grupo, conversa, anotações e avaliação.",
  );
}

main().catch((error: unknown) => {
  console.error(
    `Falha ao criar o conteúdo de demonstração: ${error instanceof Error ? error.message : "erro desconhecido"}`,
  );
  process.exitCode = 1;
});
