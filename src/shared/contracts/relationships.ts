import { z } from "zod";

/**
 * Contratos de vínculos, bloqueios e personais (REQUISITOS §6 e §7). Usados
 * pela API e pela interface; a interface não importa de `modules/`.
 */

/** Código de conexão digitado pelo aluno. Aceita hífen e espaços; a normalização é feita no servidor. */
export const connectionCodeInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "Informe o código de conexão.")
      .max(40, "Código inválido.")
      .regex(/^[A-Za-z0-9\s-]+$/, "Código inválido."),
  })
  .strict();

export const blockStudentSchema = z
  .object({
    studentId: z.uuid("Aluno inválido."),
  })
  .strict();

export type ConnectionCodeInput = z.infer<typeof connectionCodeInputSchema>;
export type BlockStudentInput = z.infer<typeof blockStudentSchema>;

/** Identificação de um personal mostrada ao aluno antes de confirmar a conexão (REQUISITOS §6.1). */
export interface ConnectionPreviewView {
  trainer: { fullName: string; username: string };
  codeExpiresAt: string;
}

/** Vínculo visto pelo aluno: personais ativos. */
export interface StudentTrainerView {
  relationshipId: string;
  trainerName: string;
  trainerUsername: string;
  startedAt: string;
}

/** Vínculo visto pelo personal: alunos ativos, com indicação de bloqueio. */
export interface TrainerStudentView {
  relationshipId: string;
  studentId: string;
  studentName: string;
  studentUsername: string;
  startedAt: string;
  blocked: boolean;
}

/** Código gerado pelo personal. O código em claro é exibido uma única vez. */
export interface ConnectionCodeView {
  code: string;
  expiresAt: string;
}

export interface BlockView {
  studentId: string;
  studentName: string;
  studentUsername: string;
  blockedAt: string;
}
