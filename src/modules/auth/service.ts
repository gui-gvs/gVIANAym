import { requireAuthenticated, type Actor, type AuthenticatedActor } from "@/authorization/actor";
import type { DbOrTx } from "@/db/client";
import { AppError } from "@/shared/errors/app-error";
import type { AppDeps } from "@/shared/deps";
import { verificationMessage } from "@/shared/email/templates";
import { type LoginInput, type SignupInput } from "@/shared/contracts/account";
import type { SessionsView, SessionView } from "@/shared/contracts/views";
import { encryptCpf, hashCpf } from "@/shared/security/cpf";
import { consumeDecoyVerification, hashPassword, verifyPassword } from "@/shared/security/password";
import {
  findUserByCpfHash,
  findUserByEmail,
  findUserByIdentifier,
  findUserByUsername,
  insertUserWithDefaults,
  updateUser,
} from "@/modules/users/repository";
import { listActiveSessions, revokeOwnSession, revokeSessions } from "@/modules/auth/repository";
import { createSession, type CreatedSession } from "@/modules/auth/session";
import {
  assertLoginAllowed,
  clearLoginFailures,
  recordLoginFailure,
  throttleKey,
} from "@/modules/auth/login-throttle";
import {
  codeOutcomeToError,
  consumeVerificationCode,
  issueVerificationCode,
  type CodeOutcome,
} from "@/modules/auth/verification";

/**
 * Fluxos de autenticação: cadastro, verificação, login, recuperação e sessões.
 * Cada operação recebe dependências por parâmetro (`AppDeps`) e nunca lê o
 * ambiente diretamente, o que permite testá-la com banco real e relógio controlado.
 */

type FailedOutcome = Exclude<CodeOutcome, { outcome: "ok" }>;

/** Rejeita, dentro da transação, dados já usados por outra conta. */
async function assertAvailable(
  db: DbOrTx,
  input: { email: string; username: string; cpfHash: string },
): Promise<void> {
  const fields = [];

  if (await findUserByEmail(db, input.email)) {
    fields.push({ field: "email", message: "Este e-mail já está cadastrado." });
  }
  if (await findUserByUsername(db, input.username)) {
    fields.push({ field: "username", message: "Este usuário já está em uso." });
  }
  if (await findUserByCpfHash(db, input.cpfHash)) {
    fields.push({ field: "cpf", message: "Este CPF já está cadastrado." });
  }

  if (fields.length > 0) {
    throw new AppError("CONFLICT", "Já existe uma conta com estes dados.", { fields });
  }
}

/** Traduz violação de unicidade (corrida entre dois cadastros) em conflito de API. */
function mapUniqueViolation(error: unknown): unknown {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
    return new AppError("CONFLICT", "Já existe uma conta com estes dados.");
  }
  return error;
}

export async function signUp(deps: AppDeps, input: SignupInput): Promise<{ email: string }> {
  const passwordHash = await hashPassword(input.password);
  const cpfHash = hashCpf(deps.keys, input.cpf);
  const cpfEncrypted = encryptCpf(deps.keys, input.cpf);

  try {
    await deps.db.transaction(async (tx) => {
      await assertAvailable(tx, { email: input.email, username: input.username, cpfHash });

      const userId = await insertUserWithDefaults(tx, {
        cpfHash,
        cpfEncrypted,
        fullName: input.fullName,
        birthDate: input.birthDate,
        email: input.email,
        username: input.username,
        passwordHash,
      });

      const code = await issueVerificationCode(deps, tx, {
        userId,
        purpose: "email",
        targetEmail: input.email,
      });

      // Envio dentro da transação: se o e-mail falhar, a conta não é criada.
      await deps.mailer.send(verificationMessage("email", input.email, code));
    });
  } catch (error) {
    throw mapUniqueViolation(error);
  }

  return { email: input.email };
}

export async function verifyEmail(
  deps: AppDeps,
  input: { email: string; code: string },
  userAgent: string | null,
): Promise<CreatedSession> {
  const result = await deps.db.transaction(
    async (tx): Promise<{ session: CreatedSession } | { failure: FailedOutcome }> => {
      const user = await findUserByEmail(tx, input.email);

      if (!user || user.emailVerifiedAt) {
        return { failure: { outcome: "invalid" } };
      }

      const outcome = await consumeVerificationCode(deps, tx, {
        userId: user.id,
        purpose: "email",
        code: input.code,
      });

      if (outcome.outcome !== "ok") {
        return { failure: outcome };
      }

      const now = deps.clock();
      await updateUser(tx, user.id, { emailVerifiedAt: now }, now);
      return { session: await createSession(deps, tx, user.id, userAgent) };
    },
  );

  if ("failure" in result) {
    throw codeOutcomeToError(result.failure);
  }

  return result.session;
}

export async function resendVerification(deps: AppDeps, input: { email: string }): Promise<void> {
  await deps.db.transaction(async (tx) => {
    const user = await findUserByEmail(tx, input.email);

    // Resposta idêntica para conta inexistente ou já verificada (ADR-0012).
    if (!user || user.emailVerifiedAt) {
      return;
    }

    const code = await issueVerificationCode(deps, tx, {
      userId: user.id,
      purpose: "email",
      targetEmail: user.email,
    });

    await deps.mailer.send(verificationMessage("email", user.email, code));
  });
}

export async function login(
  deps: AppDeps,
  input: LoginInput,
  userAgent: string | null,
): Promise<CreatedSession & { userId: string }> {
  const key = throttleKey(deps.keys, input.identifier);
  await assertLoginAllowed(deps.db, key, deps.clock());

  const user = await findUserByIdentifier(deps.db, input.identifier);

  if (!user) {
    await consumeDecoyVerification(input.password);
    await recordLoginFailure(deps.db, key, deps.clock());
    throw invalidCredentials();
  }

  const passwordOk = await verifyPassword(user.passwordHash, input.password);
  if (!passwordOk) {
    await recordLoginFailure(deps.db, key, deps.clock());
    throw invalidCredentials();
  }

  // Senha correta zera a contagem, mesmo que o e-mail ainda não esteja confirmado.
  await clearLoginFailures(deps.db, key);

  if (!user.emailVerifiedAt) {
    throw new AppError("EMAIL_NOT_VERIFIED", "Confirme seu e-mail antes de entrar.");
  }

  const session = await createSession(deps, deps.db, user.id, userAgent);
  return { ...session, userId: user.id };
}

function invalidCredentials(): AppError {
  return new AppError("UNAUTHENTICATED", "E-mail, usuário ou senha inválidos.");
}

export async function logout(deps: AppDeps, actor: Actor): Promise<void> {
  const user = requireAuthenticated(actor);

  if (user.sessionId) {
    await revokeOwnSession(deps.db, user.userId, user.sessionId, deps.clock());
  }
}

export async function requestPasswordReset(deps: AppDeps, input: { email: string }): Promise<void> {
  await deps.db.transaction(async (tx) => {
    const user = await findUserByEmail(tx, input.email);

    if (!user || !user.emailVerifiedAt) {
      return;
    }

    try {
      const code = await issueVerificationCode(deps, tx, {
        userId: user.id,
        purpose: "password_reset",
        targetEmail: user.email,
      });
      await deps.mailer.send(verificationMessage("password_reset", user.email, code));
    } catch (error) {
      // Dentro do intervalo de reenvio, a resposta continua igual à de conta inexistente.
      if (error instanceof AppError && error.code === "RATE_LIMITED") {
        return;
      }
      throw error;
    }
  });
}

export async function confirmPasswordReset(
  deps: AppDeps,
  input: { email: string; code: string; newPassword: string },
): Promise<void> {
  const newPasswordHash = await hashPassword(input.newPassword);

  const outcome = await deps.db.transaction(async (tx): Promise<CodeOutcome> => {
    const user = await findUserByEmail(tx, input.email);

    if (!user || !user.emailVerifiedAt) {
      return { outcome: "invalid" };
    }

    const result = await consumeVerificationCode(deps, tx, {
      userId: user.id,
      purpose: "password_reset",
      code: input.code,
    });

    if (result.outcome === "ok") {
      const now = deps.clock();
      await updateUser(tx, user.id, { passwordHash: newPasswordHash }, now);
      // Troca de senha encerra todas as sessões, inclusive a atual (ADR-0012).
      await revokeSessions(tx, user.id, now);
    }

    return result;
  });

  if (outcome.outcome !== "ok") {
    throw codeOutcomeToError(outcome);
  }
}

export async function listSessions(deps: AppDeps, actor: Actor): Promise<SessionsView> {
  const user = requireAuthenticated(actor);
  const rows = await listActiveSessions(deps.db, user.userId, deps.clock());

  return {
    sessions: rows.map((row): SessionView => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
      userAgent: row.userAgent,
      current: row.id === user.sessionId,
    })),
  };
}

export async function revokeSession(deps: AppDeps, actor: Actor, sessionId: string): Promise<void> {
  const user = requireAuthenticated(actor);
  const revoked = await revokeOwnSession(deps.db, user.userId, sessionId, deps.clock());

  if (!revoked) {
    throw new AppError("NOT_FOUND", "Sessão não encontrada.");
  }
}

export async function revokeOtherSessions(deps: AppDeps, actor: Actor): Promise<number> {
  const user: AuthenticatedActor = requireAuthenticated(actor);
  return revokeSessions(deps.db, user.userId, deps.clock(), user.sessionId);
}
