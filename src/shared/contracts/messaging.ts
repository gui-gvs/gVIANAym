import { z } from "zod";

export const messageInputSchema = z
  .object({
    body: z.string().trim().min(1, "Escreva a mensagem.").max(2000, "Mensagem muito longa."),
  })
  .strict();

export const noteInputSchema = z
  .object({
    kind: z.enum(["observation", "notice"]),
    visibility: z.enum(["private", "student"]),
    body: z.string().trim().min(1, "Escreva a anotação.").max(2000, "Anotação muito longa."),
  })
  .strict();

export const noteUpdateSchema = z
  .object({
    kind: z.enum(["observation", "notice"]).optional(),
    visibility: z.enum(["private", "student"]).optional(),
    body: z
      .string()
      .trim()
      .min(1, "Escreva a anotação.")
      .max(2000, "Anotação muito longa.")
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Informe ao menos um campo.");

export type MessageInput = z.infer<typeof messageInputSchema>;
export type NoteInput = z.infer<typeof noteInputSchema>;
export type NoteUpdateInput = z.infer<typeof noteUpdateSchema>;

export interface MessageView {
  id: string;
  body: string;
  mine: boolean;
  createdAt: string;
}

export interface ChatSummaryView {
  trainerId: string;
  trainerName: string | null;
  studentId: string;
  studentName: string | null;
  /** Verdadeiro se há vínculo ativo. */
  active: boolean;
  /** Verdadeiro se o personal bloqueou o aluno. */
  blocked: boolean;
  /** Verdadeiro se o usuário pode enviar mensagens agora. */
  canSend: boolean;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
}

export interface NoteView {
  id: string;
  trainerId: string;
  kind: "observation" | "notice";
  visibility: "private" | "student";
  body: string;
  /** Verdadeiro se o usuário que consulta é o autor (só o autor pode alterar). */
  canEdit: boolean;
  createdAt: string;
  updatedAt: string;
}
