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

export const assignWorkoutSchema = z
  .object({
    studentId: z.uuid({ message: "Escolha um aluno." }),
    scheduleKind: z.enum(scheduleKindValues, { message: "Escolha o tipo de programação." }),
    periodStart: isoDate,
    /** Obrigatório no período fixo; no início flexível a janela tem 7 dias e é calculada. */
    periodEnd: isoDate
      .nullable()
      .optional()
      .transform((value) => value ?? null),
  })
  .strict()
  .superRefine((value, ctx) => {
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
  items: WorkoutItemView[];
  createdAt: string;
}

export type WorkoutInput = z.infer<typeof workoutInputSchema>;
export type AssignWorkoutInput = z.infer<typeof assignWorkoutSchema>;
