import type { DbOrTx } from "@/db/client";
import { AppError } from "@/shared/errors/app-error";
import { requireAuthenticated, type Actor, type AuthenticatedActor } from "@/authorization/actor";
import {
  findActiveBlock,
  findActiveRelationship,
  findTrainer,
} from "@/modules/relationships/repository";

/**
 * Políticas de acesso entre usuários (REQUISITOS §18). Toda decisão de acesso a
 * dados de outra pessoa passa por aqui, no backend. A interface pode esconder
 * botões, mas nunca é a barreira de segurança.
 *
 * Quando o recurso não é do ator, a resposta é NOT_FOUND, não FORBIDDEN, para
 * não revelar se o outro usuário existe (enumeração).
 */

/** Exige um personal habilitado (linha em `trainers`). */
export async function requireTrainer(db: DbOrTx, actor: Actor): Promise<AuthenticatedActor> {
  const ator = requireAuthenticated(actor);
  const trainer = await findTrainer(db, ator.userId);

  if (!trainer) {
    throw new AppError("FORBIDDEN", "Esta área é exclusiva de personais habilitados.");
  }

  return ator;
}

/** Personal só acessa aluno com vínculo ativo (REQUISITOS §18, regra 2). */
export async function assertTrainerCanAccessStudent(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
): Promise<void> {
  const relationship = await findActiveRelationship(db, trainerId, studentId);

  if (!relationship) {
    throw new AppError("NOT_FOUND", "Aluno não encontrado.");
  }
}

/** Verdadeiro se o personal bloqueou o aluno (REQUISITOS §7). */
export async function isBlockedBy(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
): Promise<boolean> {
  return (await findActiveBlock(db, trainerId, studentId)) !== undefined;
}
