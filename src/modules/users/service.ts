import { requireAuthenticated, type Actor } from "@/authorization/actor";
import { findTrainer } from "@/modules/relationships/repository";
import { recordAudit } from "@/modules/audit/service";
import { AppError } from "@/shared/errors/app-error";
import type { AppDeps } from "@/shared/deps";
import { verificationMessage } from "@/shared/email/templates";
import type { ProfileUpdateInput } from "@/shared/contracts/account";
import type { AccountView } from "@/shared/contracts/views";
import { decryptCpf, maskCpf } from "@/shared/security/cpf";
import { hashPassword, verifyPassword } from "@/shared/security/password";
import {
  codeOutcomeToError,
  consumeVerificationCode,
  issueVerificationCode,
} from "@/modules/auth/verification";
import { revokeSessions } from "@/modules/auth/repository";
import { deletionDeadline } from "@/modules/auth/rules";
import {
  findProfile,
  findUserByEmail,
  findUserById,
  findUserByUsername,
  listRoles,
  updateProfile,
  updateUser,
  type UserRecord,
} from "@/modules/users/repository";

/**
 * Conta do usuário autenticado: perfil, senha, e-mail e exclusão.
 * Toda operação usa o id do ator, nunca um id vindo do cliente, para que
 * um usuário não consiga alterar a conta de outro (AGENTS §6 e §10).
 */

export type { AccountView } from "@/shared/contracts/views";

async function loadOwnAccount(
  deps: AppDeps,
  actor: Actor,
): Promise<{ user: UserRecord; sessionId?: string }> {
  const ator = requireAuthenticated(actor);
  const user = await findUserById(deps.db, ator.userId);

  if (!user) {
    throw new AppError("UNAUTHENTICATED", "Autenticação necessária.");
  }

  return { user, sessionId: ator.sessionId };
}

/** Senha atual errada é erro de campo, não de autenticação, para a interface indicar o campo. */
async function assertCurrentPassword(user: UserRecord, password: string): Promise<void> {
  if (!(await verifyPassword(user.passwordHash, password))) {
    throw new AppError("VALIDATION_ERROR", "A senha atual está incorreta.", {
      fields: [{ field: "password", message: "A senha atual está incorreta." }],
    });
  }
}

export async function getAccount(deps: AppDeps, actor: Actor): Promise<AccountView> {
  const { user } = await loadOwnAccount(deps, actor);
  const profile = await findProfile(deps.db, user.id);
  const roles = await listRoles(deps.db, user.id);
  const cpfDigits = decryptCpf(deps.keys, user.cpfEncrypted);

  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    emailVerified: user.emailVerifiedAt !== null,
    birthDate: user.birthDate,
    cpfMasked: maskCpf(cpfDigits),
    status: user.status,
    deletionRequestedAt: user.deletionRequestedAt?.toISOString() ?? null,
    deletionDeadline: user.deletionRequestedAt
      ? deletionDeadline(user.deletionRequestedAt).toISOString()
      : null,
    roles,
    notificationsEnabled: profile?.notificationsEnabled ?? true,
    accessibility: (profile?.accessibility as Record<string, boolean> | undefined) ?? {},
  };
}

export async function updateAccountProfile(
  deps: AppDeps,
  actor: Actor,
  input: ProfileUpdateInput,
): Promise<AccountView> {
  const { user } = await loadOwnAccount(deps, actor);
  const now = deps.clock();

  await deps.db.transaction(async (tx) => {
    if (input.username !== undefined && input.username !== user.username) {
      const taken = await findUserByUsername(tx, input.username);
      if (taken && taken.id !== user.id) {
        throw new AppError("CONFLICT", "Este usuário já está em uso.", {
          fields: [{ field: "username", message: "Este usuário já está em uso." }],
        });
      }
    }

    const accountPatch: { fullName?: string; username?: string } = {};
    if (input.fullName !== undefined) accountPatch.fullName = input.fullName;
    if (input.username !== undefined) accountPatch.username = input.username;

    if (Object.keys(accountPatch).length > 0) {
      await updateUser(tx, user.id, accountPatch, now);
    }

    await updateProfile(tx, user.id, {
      ...(input.notificationsEnabled !== undefined
        ? { notificationsEnabled: input.notificationsEnabled }
        : {}),
      ...(input.accessibility !== undefined ? { accessibility: input.accessibility } : {}),
    });
  });

  return getAccount(deps, actor);
}

export async function changePassword(
  deps: AppDeps,
  actor: Actor,
  input: { currentPassword: string; newPassword: string },
): Promise<{ revokedSessions: number }> {
  const { user, sessionId } = await loadOwnAccount(deps, actor);
  await assertCurrentPassword(user, input.currentPassword);

  if (input.currentPassword === input.newPassword) {
    throw new AppError("VALIDATION_ERROR", "A nova senha deve ser diferente da atual.", {
      fields: [{ field: "newPassword", message: "A nova senha deve ser diferente da atual." }],
    });
  }

  const passwordHash = await hashPassword(input.newPassword);
  const now = deps.clock();

  return deps.db.transaction(async (tx) => {
    await updateUser(tx, user.id, { passwordHash }, now);
    // Encerra as outras sessões; a atual continua válida (ADR-0012).
    const revokedSessions = await revokeSessions(tx, user.id, now, sessionId);
    return { revokedSessions };
  });
}

export async function requestEmailChange(
  deps: AppDeps,
  actor: Actor,
  input: { password: string; newEmail: string },
): Promise<void> {
  const { user } = await loadOwnAccount(deps, actor);
  await assertCurrentPassword(user, input.password);

  if (input.newEmail === user.email) {
    throw new AppError("VALIDATION_ERROR", "Este já é o seu e-mail atual.", {
      fields: [{ field: "newEmail", message: "Este já é o seu e-mail atual." }],
    });
  }

  await deps.db.transaction(async (tx) => {
    if (await findUserByEmail(tx, input.newEmail)) {
      throw new AppError("CONFLICT", "Este e-mail já está cadastrado.", {
        fields: [{ field: "newEmail", message: "Este e-mail já está cadastrado." }],
      });
    }

    const code = await issueVerificationCode(deps, tx, {
      userId: user.id,
      purpose: "email_change",
      targetEmail: input.newEmail,
    });

    // O código vai ao novo endereço: quem confirma é o dono dele.
    await deps.mailer.send(verificationMessage("email_change", input.newEmail, code));
  });
}

export async function confirmEmailChange(
  deps: AppDeps,
  actor: Actor,
  input: { code: string },
): Promise<AccountView> {
  const { user } = await loadOwnAccount(deps, actor);

  const result = await deps.db.transaction(async (tx) => {
    const outcome = await consumeVerificationCode(deps, tx, {
      userId: user.id,
      purpose: "email_change",
      code: input.code,
    });

    if (outcome.outcome !== "ok") {
      return outcome;
    }

    if (await findUserByEmail(tx, outcome.targetEmail)) {
      throw new AppError("CONFLICT", "Este e-mail já está cadastrado.");
    }

    const now = deps.clock();
    await updateUser(tx, user.id, { email: outcome.targetEmail, emailVerifiedAt: now }, now);
    return outcome;
  });

  // Falha de código é lançada depois do commit: a contagem de tentativas já foi gravada.
  if (result.outcome !== "ok") {
    throw codeOutcomeToError(result);
  }

  return getAccount(deps, actor);
}

export async function requestAccountDeletion(
  deps: AppDeps,
  actor: Actor,
  input: { password: string },
): Promise<{ deletionRequestedAt: string; deletionDeadline: string }> {
  const { user } = await loadOwnAccount(deps, actor);
  await assertCurrentPassword(user, input.password);

  const requestedAt = user.deletionRequestedAt ?? deps.clock();

  if (user.status !== "pending_deletion") {
    await updateUser(
      deps.db,
      user.id,
      { status: "pending_deletion", deletionRequestedAt: requestedAt },
      deps.clock(),
    );
  }

  await recordAudit(
    deps.db,
    {
      actorId: user.id,
      action: "account.deletion_requested",
      targetType: "account",
      targetId: user.id,
    },
    deps.clock(),
  );

  return {
    deletionRequestedAt: requestedAt.toISOString(),
    deletionDeadline: deletionDeadline(requestedAt).toISOString(),
  };
}

export async function cancelAccountDeletion(deps: AppDeps, actor: Actor): Promise<void> {
  const { user } = await loadOwnAccount(deps, actor);

  if (user.status !== "pending_deletion") {
    throw new AppError("NOT_FOUND", "Não há pedido de exclusão para cancelar.");
  }

  await updateUser(deps.db, user.id, { status: "active", deletionRequestedAt: null }, deps.clock());
  await recordAudit(
    deps.db,
    {
      actorId: user.id,
      action: "account.deletion_cancelled",
      targetType: "account",
      targetId: user.id,
    },
    deps.clock(),
  );
}

/**
 * Contexto da sessão para a interface: quem é e se tem papel de personal.
 * Usado pelo shell para montar a navegação (sem expor dados sensíveis).
 */
export async function getSessionContext(
  deps: AppDeps,
  actor: Actor,
): Promise<{ userId: string; fullName: string; username: string; isTrainer: boolean }> {
  const { user } = await loadOwnAccount(deps, actor);
  const trainer = await findTrainer(deps.db, user.id);
  return {
    userId: user.id,
    fullName: user.fullName,
    username: user.username,
    isTrainer: trainer !== undefined,
  };
}
