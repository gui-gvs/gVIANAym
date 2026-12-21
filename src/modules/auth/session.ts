import type { DbOrTx } from "@/db/client";
import type { Actor } from "@/authorization/actor";
import type { AppDeps } from "@/shared/deps";
import { generateSessionToken, hashSessionToken } from "@/shared/security/tokens";
import { findActiveSessionByTokenHash, insertSession } from "@/modules/auth/repository";
import { sessionExpiresAt } from "@/modules/auth/rules";

/**
 * Criação e resolução de sessões. O banco guarda apenas o hash do token (ADR-0012).
 */

export interface CreatedSession {
  token: string;
  expiresAt: Date;
}

export async function createSession(
  deps: AppDeps,
  db: DbOrTx,
  userId: string,
  userAgent: string | null,
): Promise<CreatedSession> {
  const now = deps.clock();
  const token = generateSessionToken();
  const expiresAt = sessionExpiresAt(now, deps.sessionTtlDays);

  await insertSession(db, {
    userId,
    tokenHash: hashSessionToken(token),
    expiresAt,
    userAgent: userAgent ? userAgent.slice(0, 500) : null,
  });

  return { token, expiresAt };
}

/**
 * Identifica o ator a partir do token do cookie. Sessão revogada, expirada
 * ou de conta sem e-mail verificado resulta em ator anônimo.
 */
export async function resolveActor(deps: AppDeps, token: string | undefined): Promise<Actor> {
  if (!token) {
    return { kind: "anonymous" };
  }

  const session = await findActiveSessionByTokenHash(
    deps.db,
    hashSessionToken(token),
    deps.clock(),
  );

  if (!session || session.emailVerifiedAt === null) {
    return { kind: "anonymous" };
  }

  return { kind: "user", userId: session.userId, sessionId: session.sessionId };
}
