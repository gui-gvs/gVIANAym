import { z } from "zod";

const optionalText = (max: number) =>
  z
    .union([z.string().trim().max(max, `Use no máximo ${max} caracteres.`), z.null()])
    .optional()
    .transform((value) => (value ? value : null));

export const groupInputSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome do grupo.").max(120, "Nome muito longo."),
    description: optionalText(500),
  })
  .strict();

export const addMemberSchema = z
  .object({ studentId: z.uuid({ message: "Escolha um aluno." }) })
  .strict();

export const announcementSchema = z
  .object({
    body: z.string().trim().min(1, "Escreva o comunicado.").max(2000, "Comunicado muito longo."),
  })
  .strict();

export const notifyPreferenceSchema = z.object({ notifyAnnouncements: z.boolean() }).strict();

export type GroupInput = z.infer<typeof groupInputSchema>;

export interface GroupView {
  id: string;
  name: string;
  description: string | null;
  archived: boolean;
  createdAt: string;
}

export interface GroupMemberView {
  studentId: string;
  studentName: string;
  studentUsername: string;
  joinedAt: string;
  blocked: boolean;
}

export interface AnnouncementView {
  id: string;
  body: string;
  createdAt: string;
}

export interface StudentGroupView {
  groupId: string;
  groupName: string;
  trainerName: string;
  archived: boolean;
  notifyAnnouncements: boolean;
  joinedAt: string;
}
