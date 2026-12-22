import { z } from "zod";
import type { MuscleGroup } from "@/shared/contracts/exercises";

/** Data no formato AAAA-MM-DD (calendário, sem fuso). */
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a data no formato AAAA-MM-DD.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, "Data inválida.");

const optionalText = (max: number) =>
  z
    .union([z.string().trim().max(max, `Use no máximo ${max} caracteres.`), z.null()])
    .optional()
    .transform((value) => (value ? value : null));

export const workoutItemSchema = z.object({
  exerciseId: z.uuid({ message: "Escolha um exercício da biblioteca." }),
  sets: z.number().int().min(1, "Mínimo de 1 série.").max(20, "Máximo de 20 séries."),
  reps: optionalText(20),
  restSeconds: z
    .number()
    .int()
    .min(0, "Descanso não pode ser negativo.")
    .max(600, "Descanso máximo de 600 segundos."),
  loadKg: z
    .union([
      z.number().min(0, "Carga não pode ser negativa.").max(1000, "Carga muito alta."),
      z.null(),
    ])
    .optional()
    .transform((value) => value ?? null),
  notes: optionalText(500),
});

export const workoutInputSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome do treino.").max(120, "Nome muito longo."),
    description: optionalText(2000),
    items: z.array(workoutItemSchema).max(40, "Um treino aceita no máximo 40 exercícios."),
  })
  .strict();

export const scheduleKindValues = ["fixed_period", "flexible_start"] as const;

const scheduleObject = z.object({
  scheduleKind: z.enum(scheduleKindValues, { message: "Escolha o tipo de programação." }),
  periodStart: isoDate,
  /** Obrigatório no período fixo; no início flexível a janela tem 7 dias e é calculada. */
  periodEnd: isoDate
    .nullable()
    .optional()
    .transform((value) => value ?? null),
});

type ScheduleValue = z.infer<typeof scheduleObject>;

function checkSchedule(value: ScheduleValue, ctx: z.RefinementCtx): void {
  if (value.scheduleKind === "fixed_period" && value.periodEnd === null) {
    ctx.addIssue({
      code: "custom",
      path: ["periodEnd"],
      message: "Informe a data final do período.",
    });
  }
  if (value.scheduleKind === "flexible_start" && value.periodEnd !== null) {
    ctx.addIssue({
      code: "custom",
      path: ["periodEnd"],
      message: "No início flexível a janela é de 7 dias e não recebe data final.",
    });
  }
  if (value.periodEnd !== null && value.periodEnd < value.periodStart) {
    ctx.addIssue({
      code: "custom",
      path: ["periodEnd"],
      message: "A data final não pode ser anterior à inicial.",
    });
  }
}

export const assignWorkoutSchema = scheduleObject
  .extend({ studentId: z.uuid({ message: "Escolha um aluno." }) })
  .strict()
  .superRefine(checkSchedule);

/** Atribuição a um grupo: a programação vale para todos os membros elegíveis. */
export const assignGroupSchema = scheduleObject.strict().superRefine(checkSchedule);

/** Aula compartilhada: vários alunos, com exercícios opcionalmente diferentes para cada um. */
export const classAssignSchema = scheduleObject
  .extend({
    title: z.string().trim().min(2, "Dê um nome à aula.").max(120, "Nome muito longo."),
    studentIds: z
      .array(z.uuid())
      .min(1, "Escolha ao menos um aluno.")
      .max(50, "Uma aula aceita até 50 alunos.")
      .refine((ids) => new Set(ids).size === ids.length, "Aluno repetido na aula."),
    overrides: z
      .array(
        z.object({
          studentId: z.uuid(),
          items: z.array(workoutItemSchema).min(1, "Informe ao menos um exercício.").max(40),
        }),
      )
      .optional()
      .transform((value) => value ?? []),
  })
  .strict()
  .superRefine((value, ctx) => {
    checkSchedule(value, ctx);
    for (const override of value.overrides) {
      if (!value.studentIds.includes(override.studentId)) {
        ctx.addIssue({
          code: "custom",
          path: ["overrides"],
          message: "Exercícios personalizados só para alunos da aula.",
        });
      }
    }
  });

export const workoutListQuerySchema = z
  .object({
    status: z.enum(["active", "archived"]).optional(),
  })
  .strict();

export interface WorkoutItemView {
  id: string;
  position: number;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  sets: number;
  reps: string | null;
  restSeconds: number;
  loadKg: number | null;
  notes: string | null;
}

export interface WorkoutView {
  id: string;
  name: string;
  description: string | null;
  status: "active" | "archived";
  items: WorkoutItemView[];
  createdAt: string;
  updatedAt: string;
}

export interface ExecutionLoadView {
  itemId: string;
  setNumber: number;
  loadKg: number;
  completed: boolean;
}

export interface ExecutionView {
  status: "running" | "paused" | "finished";
  startedAt: string;
  finishedAt: string | null;
  /** Tempo efetivo calculado pelo servidor, sem as pausas. */
  elapsedSeconds: number;
  loads: ExecutionLoadView[];
}

export type DisplayStatus =
  "awaiting_start_choice" | "scheduled" | "pending" | "in_progress" | "completed" | "not_done";

export interface AssignmentView {
  id: string;
  workoutId: string;
  workoutName: string;
  studentId: string;
  studentName: string;
  scheduleKind: (typeof scheduleKindValues)[number];
  periodStart: string;
  periodEnd: string;
  chosenStartDate: string | null;
  status: "scheduled" | "in_progress" | "completed" | "not_done";
  displayStatus: DisplayStatus;
  /** Dia em que o treino pode começar, ou nulo enquanto o aluno não escolher (início flexível). */
  opensOn: string | null;
  /** Último dia em que o treino fica pendente; depois disso vira não realizado. */
  dueOn: string;
  /** Execução: para o personal, só aparece depois que o aluno finaliza (REQUISITOS §11). */
  execution: ExecutionView | null;
  items: WorkoutItemView[];
  createdAt: string;
}

export type WorkoutInput = z.infer<typeof workoutInputSchema>;
export type AssignWorkoutInput = z.infer<typeof assignWorkoutSchema>;

export const chooseStartSchema = z.object({ date: isoDate }).strict();

export const executionLoadsSchema = z
  .object({
    loads: z
      .array(
        z.object({
          itemId: z.uuid(),
          setNumber: z.number().int().min(0).max(20),
          loadKg: z.number().min(0, "Carga não pode ser negativa.").max(1000, "Carga muito alta."),
          /** Quando omitido, a marcação de série concluída existente é mantida. */
          completed: z.boolean().optional(),
        }),
      )
      .min(1, "Informe ao menos uma carga.")
      .max(300),
  })
  .strict();

/** Reabertura pelo personal. No período fixo informe a nova data final; no início flexível a janela é recalculada a partir de hoje. */
export const reopenSchema = z.object({ periodEnd: isoDate.optional() }).strict();
export type AssignGroupInput = z.infer<typeof assignGroupSchema>;
export type ClassAssignInput = z.infer<typeof classAssignSchema>;
