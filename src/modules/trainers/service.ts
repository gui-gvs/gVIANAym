import { and, eq, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { trainers, userRoles, users } from "@/db/schema";
import { AppError } from "@/shared/errors/app-error";
import { logger } from "@/shared/logging/logger";

/**
 * Ativação de personal (REQUISITOS §3 e §21). A função não é escolhida pelo
 * usuário: só o procedimento operacional, executado pelo responsável com acesso
 * ao servidor (`npm run ops:ativar-personal`), cria a linha em `trainers` e o
 * papel `trainer`. Não há rota pública para isso.
 */

export interface ActivationResult {
  userId: string;
  fullName: string;
  username: string;
  alreadyActive: boolean;
}

/** Rótulo gravado em `trainers.activated_by`. Não contém dados pessoais. */
export const OPERATOR_LABEL = "ops-cli";

export async function activateTrainer(
  db: Database,
  input: { email: string; operator?: string },
  now: Date,
): Promise<ActivationResult> {
  const operator = (input.operator ?? OPERATOR_LABEL).slice(0, 60);

  const result = await db.transaction(async (tx) => {
    const [user] = await tx
      .select()
      .from(users)
      .where(eq(sql`lower(${users.email})`, input.email.trim().toLowerCase()))
      .for("update")
      .limit(1);

    if (!user) {
      throw new AppError("NOT_FOUND", "Nenhuma conta encontrada com este e-mail.");
    }
    if (!user.emailVerifiedAt) {
      throw new AppError(
        "VALIDATION_ERROR",
        "A conta precisa ter o e-mail confirmado antes de ser ativada como personal.",
      );
    }
    if (user.status !== "active") {
      throw new AppError("CONFLICT", "A conta está em exclusão e não pode ser ativada.");
    }

    const [inserted] = await tx
      .insert(trainers)
      .values({ userId: user.id, activatedAt: now, activatedBy: operator })
      .onConflictDoNothing({ target: trainers.userId })
      .returning({ userId: trainers.userId });

    await tx
      .insert(userRoles)
      .values({ userId: user.id, role: "trainer", grantedAt: now })
      .onConflictDoNothing();

    return {
      userId: user.id,
      fullName: user.fullName,
      username: user.username,
      alreadyActive: inserted === undefined,
    };
  });

  logger.info({ event: result.alreadyActive ? "trainer.already_active" : "trainer.activated" });
  return result;
}

/** Verdadeiro se a conta tem a função de personal habilitada. */
export async function isActiveTrainer(db: Database, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ userId: trainers.userId })
    .from(trainers)
    .where(and(eq(trainers.userId, userId)))
    .limit(1);
  return row !== undefined;
}
