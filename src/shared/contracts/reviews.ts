import { z } from "zod";

const rating = z
  .number({ message: "Escolha uma nota de 1 a 5." })
  .int("A nota deve ser um número inteiro.")
  .min(1, "A nota mínima é 1.")
  .max(5, "A nota máxima é 5.");

const comment = z
  .string()
  .trim()
  .min(1, "Escreva um comentário.")
  .max(1000, "Comentário muito longo.");

export const reviewInputSchema = z.object({ rating, comment }).strict();

export const reviewUpdateSchema = z
  .object({ rating: rating.optional(), comment: comment.optional() })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Informe ao menos um campo.");

export const reviewReplySchema = z
  .object({
    body: z.string().trim().min(1, "Escreva a resposta.").max(1000, "Resposta muito longa."),
  })
  .strict();

export type ReviewInput = z.infer<typeof reviewInputSchema>;
export type ReviewUpdateInput = z.infer<typeof reviewUpdateSchema>;
export type ReviewReplyInput = z.infer<typeof reviewReplySchema>;

export interface ReviewView {
  id: string;
  rating: number;
  comment: string;
  /** Iniciais do aluno (REQUISITOS §2.1: iniciais em vez de foto). */
  reviewerInitials: string;
  /** Verdadeiro se a avaliação é do usuário que consulta. */
  mine: boolean;
  reply: { body: string; repliedAt: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface TrainerReviewsView {
  trainerId: string;
  trainerName: string | null;
  summary: { average: number | null; count: number };
  /** Verdadeiro se o usuário pode criar a primeira avaliação deste personal. */
  canReview: boolean;
  /** Verdadeiro se o usuário que consulta é o personal. */
  isTrainer: boolean;
  reviews: ReviewView[];
}
