import { and, desc, eq, gt, isNull, ne, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { sessions, users, verificationCodes } from "@/db/schema";
import type { VerificationPurpose } from "@/shared/security/tokens";

/**
 * Único ponto de acesso às tabelas `sessions` e `verification_codes`.
 * Toda consulta de sessão ou código recebe o dono explicitamente, para que
 * nenhum serviço consiga ler ou alterar registros de outro usuário por engano.
 */

export interface SessionSummary {
  id: string;
  createdAt: Date;
  expiresAt: Date;
  userAgent: string | null;
}

/** Sessão válida associada ao token apresentado, com o estado da conta. */
export interface ResolvedSession {
  sessionId: string;
  userId: string;
  status: "active" | "pending_deletion";
  emailVerifiedAt: Date | null;
}

export async function insertSession(
  db: DbOrTx,
  values: { userId: string; tokenHash: string; expiresAt: Date; userAgent: string | null },
): Promise<string> {
  const [row] = await db.insert(sessions).values(values).returning({ id: sessions.id });

  if (!row) {
    throw new Error("Inserção de sessão não retornou identificador.");
  }

  return row.id;
}

export async function findActiveSessionByTokenHash(
  db: DbOrTx,
  tokenHash: string,
  now: Date,
): Promise<ResolvedSession | undefined> {
  const [row] = await db
    .select({
      sessionId: sessions.id,
      userId: sessions.userId,
      status: users.status,
      emailVerifiedAt: users.emailVerifiedAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now),
      ),
    )
    .limit(1);

  return row;
}

export async function listActiveSessions(
  db: DbOrTx,
  userId: string,
  now: Date,
): Promise<SessionSummary[]> {
  return db
    .select({
      id: sessions.id,
      createdAt: sessions.createdAt,
      expiresAt: sessions.expiresAt,
      userAgent: sessions.userAgent,
    })
    .from(sessions)
    .where(
      and(eq(sessions.userId, userId), isNull(sessions.revokedAt), gt(sessions.expiresAt, now)),
    )
    .orderBy(desc(sessions.createdAt));
}

/** Revoga uma sessão, somente se pertencer ao usuário informado. Retorna true se revogou. */
export async function revokeOwnSession(
  db: DbOrTx,
  userId: string,
  sessionId: string,
  now: Date,
): Promise<boolean> {
  const updated = await db
    .update(sessions)
    .set({ revokedAt: now })
    .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .returning({ id: sessions.id });

  return updated.length > 0;
}

/** Revoga todas as sessões do usuário, exceto a informada (quando houver). */
export async function revokeSessions(
  db: DbOrTx,
  userId: string,
  now: Date,
  exceptSessionId?: string,
): Promise<number> {
  const conditions = [eq(sessions.userId, userId), isNull(sessions.revokedAt)];
  if (exceptSessionId) {
    conditions.push(ne(sessions.id, exceptSessionId));
  }

  const updated = await db
    .update(sessions)
    .set({ revokedAt: now })
    .where(and(...conditions))
    .returning({ id: sessions.id });

  return updated.length;
}

export interface NewCode {
  userId: string;
  purpose: VerificationPurpose;
  targetEmail: string;
  codeHash: string;
  expiresAt: Date;
  now: Date;
}

export async function insertCode(db: DbOrTx, values: NewCode): Promise<void> {
  await db.insert(verificationCodes).values({
    userId: values.userId,
    purpose: values.purpose,
    targetEmail: values.targetEmail,
    codeHash: values.codeHash,
    expiresAt: values.expiresAt,
    lastSentAt: values.now,
    createdAt: values.now,
  });
}

/** Invalida códigos ainda abertos da mesma finalidade, para que só o mais recente valha. */
export async function closeOpenCodes(
  db: DbOrTx,
  userId: string,
  purpose: VerificationPurpose,
  now: Date,
): Promise<void> {
  await db
    .update(verificationCodes)
    .set({ consumedAt: now })
    .where(
      and(
        eq(verificationCodes.userId, userId),
        eq(verificationCodes.purpose, purpose),
        isNull(verificationCodes.consumedAt),
      ),
    );
}

/** Código mais recente em aberto, travado para atualização (evita contagem de tentativas em corrida). */
export async function lockLatestOpenCode(tx: DbOrTx, userId: string, purpose: VerificationPurpose) {
  const [row] = await tx
    .select()
    .from(verificationCodes)
    .where(
      and(
        eq(verificationCodes.userId, userId),
        eq(verificationCodes.purpose, purpose),
        isNull(verificationCodes.consumedAt),
      ),
    )
    .orderBy(desc(verificationCodes.createdAt))
    .limit(1)
    .for("update");

  return row;
}

export async function incrementCodeAttempts(tx: DbOrTx, codeId: string): Promise<number> {
  const [row] = await tx
    .update(verificationCodes)
    .set({ attempts: sql`${verificationCodes.attempts} + 1` })
    .where(eq(verificationCodes.id, codeId))
    .returning({ attempts: verificationCodes.attempts });

  return row?.attempts ?? 0;
}

export async function consumeCode(tx: DbOrTx, codeId: string, now: Date): Promise<void> {
  await tx
    .update(verificationCodes)
    .set({ consumedAt: now })
    .where(eq(verificationCodes.id, codeId));
}

/** Último envio de código da finalidade, para o intervalo de reenvio. */
export async function findLastSentAt(
  db: DbOrTx,
  userId: string,
  purpose: VerificationPurpose,
): Promise<Date | undefined> {
  const [row] = await db
    .select({ lastSentAt: verificationCodes.lastSentAt })
    .from(verificationCodes)
    .where(and(eq(verificationCodes.userId, userId), eq(verificationCodes.purpose, purpose)))
    .orderBy(desc(verificationCodes.createdAt))
    .limit(1);

  return row?.lastSentAt;
}
