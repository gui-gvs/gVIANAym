import { z } from "zod";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a data no formato AAAA-MM-DD.")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Data inválida.");

const optionalText = (max: number) =>
  z
    .union([z.string().trim().max(max, `Use no máximo ${max} caracteres.`), z.null()])
    .optional()
    .transform((value) => (value ? value : null));

const goalFields = {
  name: z.string().trim().min(2, "Informe o nome da meta.").max(120, "Nome muito longo."),
  description: optionalText(1000),
  startDate: isoDate,
  dueDate: isoDate,
};

function checkPeriod(value: { startDate?: string; dueDate?: string }, ctx: z.RefinementCtx): void {
  if (value.startDate && value.dueDate && value.dueDate < value.startDate) {
    ctx.addIssue({
      code: "custom",
      message: "O prazo não pode ser anterior à data de início.",
      path: ["dueDate"],
    });
  }
}

/** Meta pessoal criada pelo aluno (REQUISITOS §13.1). */
export const personalGoalSchema = z
  .object({
    ...goalFields,
    sharedWithTrainers: z.boolean().optional().default(false),
  })
  .strict()
  .superRefine(checkPeriod);

/** Meta criada pelo personal para um aluno com vínculo ativo (REQUISITOS §13.2). */
export const trainerGoalSchema = z
  .object({
    studentId: z.uuid({ message: "Escolha um aluno." }),
    ...goalFields,
    responsible: z.enum(["student", "trainer"]).default("student"),
  })
  .strict()
  .superRefine(checkPeriod);

/**
 * Atualização de meta. Quem pode alterar cada campo é decidido no serviço,
 * conforme o tipo da meta e o responsável (ver ADR-0020).
 */
export const goalUpdateSchema = z
  .object({
    name: goalFields.name.optional(),
    description: goalFields.description.optional(),
    startDate: isoDate.optional(),
    dueDate: isoDate.optional(),
    progress: z.number().int().min(0).max(100).optional(),
    status: z.enum(["in_progress", "achieved", "cancelled"]).optional(),
    sharedWithTrainers: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Informe ao menos um campo.")
  .superRefine(checkPeriod);

export type PersonalGoalInput = z.infer<typeof personalGoalSchema>;
export type TrainerGoalInput = z.infer<typeof trainerGoalSchema>;
export type GoalUpdateInput = z.infer<typeof goalUpdateSchema>;

export interface GoalView {
  id: string;
  kind: "personal" | "trainer";
  name: string;
  description: string | null;
  startDate: string;
  dueDate: string;
  progress: number;
  status: "in_progress" | "achieved" | "cancelled";
  responsible: "student" | "trainer";
  sharedWithTrainers: boolean;
  /** Nome do personal que criou a meta, quando for meta do personal. */
  trainerName: string | null;
  /** Verdadeiro se o usuário que consulta pode alterar a meta. */
  canEdit: boolean;
  /** Verdadeiro se o usuário que consulta pode alterar o progresso e o status. */
  canUpdateProgress: boolean;
  updatedAt: string;
}
