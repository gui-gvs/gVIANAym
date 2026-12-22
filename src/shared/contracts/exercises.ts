import { z } from "zod";

/**
 * Contratos da biblioteca de exercícios (REQUISITOS §8). Usados pela API e pela
 * interface. Mídia é informada por URL https (ADR-0016).
 */

export const muscleGroupValues = [
  "chest",
  "back",
  "legs",
  "shoulders",
  "biceps",
  "triceps",
  "core",
  "glutes",
  "cardio",
  "mobility",
] as const;

export type MuscleGroup = (typeof muscleGroupValues)[number];

/** Rótulos em português para a interface (REQUISITOS §8 e protótipo Base44). */
export const muscleGroupLabels: Record<MuscleGroup, string> = {
  chest: "Peito",
  back: "Costas",
  legs: "Pernas",
  shoulders: "Ombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  core: "Core",
  glutes: "Glúteos",
  cardio: "Cardio",
  mobility: "Mobilidade",
};

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .optional()
    .transform((value) => (value === undefined || value === "" ? null : value));

const optionalHttps = z
  .string()
  .trim()
  .max(500, "Endereço muito longo.")
  .optional()
  .transform((value) => (value === undefined || value === "" ? null : value))
  .refine(
    (value) => value === null || /^https:\/\/[^\s]+$/.test(value),
    "Use um endereço que comece com https://.",
  );

export const exerciseInputSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome do exercício.").max(120, "Nome muito longo."),
    description: optionalText(2000),
    muscleGroup: z.enum(muscleGroupValues, { message: "Escolha um grupo muscular." }),
    defaultSets: z
      .union([
        z.number().int().min(1, "Mínimo de 1 série.").max(20, "Máximo de 20 séries."),
        z.null(),
      ])
      .optional()
      .transform((value) => value ?? null),
    defaultReps: optionalText(20),
    defaultRestSeconds: z
      .union([z.number().int().min(0).max(600, "Descanso máximo de 600 segundos."), z.null()])
      .optional()
      .transform((value) => value ?? null),
    defaultLoadKg: z
      .union([z.number().min(0).max(1000, "Carga máxima de 1000 kg."), z.null()])
      .optional()
      .transform((value) => value ?? null),
    imageUrl: optionalHttps,
    videoUrl: optionalHttps,
  })
  .strict();

/** Entrada já validada e normalizada. */
export type ExerciseInput = z.output<typeof exerciseInputSchema>;

export const exerciseListQuerySchema = z
  .object({
    group: z.enum(muscleGroupValues).optional(),
    scope: z.enum(["central", "private"]).optional(),
    q: z.string().trim().max(80).optional(),
  })
  .strict();

export const grantAuthorizationSchema = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, "Informe o usuário do personal.")
      .max(30, "Usuário inválido."),
  })
  .strict();

export interface ExerciseView {
  id: string;
  name: string;
  description: string | null;
  muscleGroup: MuscleGroup;
  muscleGroupLabel: string;
  scope: "central" | "private";
  ownerTrainerId: string | null;
  /** Verdadeiro quando o ator é o dono (pode editar e arquivar). */
  canEdit: boolean;
  defaultSets: number | null;
  defaultReps: string | null;
  defaultRestSeconds: number | null;
  defaultLoadKg: number | null;
  imageUrl: string | null;
  videoUrl: string | null;
  isDemo: boolean;
  archivedAt: string | null;
}

export interface ExerciseAuthorizationView {
  granteeTrainerId: string;
  granteeName: string;
  granteeUsername: string;
  grantedAt: string;
}
