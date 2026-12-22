import type { Actor } from "@/authorization/actor";
import { requireAuthenticated } from "@/authorization/actor";
import {
  assertTrainerCanAccessStudent,
  isBlockedBy,
  requireTrainer,
} from "@/authorization/policies";
import type { DbOrTx } from "@/db/client";
import type {
  AnnouncementView,
  GroupInput,
  GroupMemberView,
  GroupView,
  StudentGroupView,
} from "@/shared/contracts/groups";
import { AppError } from "@/shared/errors/app-error";
import type { AppDeps } from "@/shared/deps";
import { logger } from "@/shared/logging/logger";
import { lockUser } from "@/modules/relationships/repository";
import {
  endMembership,
  findActiveMember,
  findGroup,
  findGroupOwned,
  insertAnnouncement,
  insertGroup,
  insertMember,
  listAnnouncements,
  listEligibleMembers,
  listGroupsOfTrainer,
  listStudentMemberships,
  setNotifyPreference,
  updateGroupRow,
  type GroupRecord,
} from "@/modules/groups/repository";

/**
 * Grupos de alunos (REQUISITOS §12.1, §12.3, §18).
 *
 * - Só o personal autor gerencia o grupo. Outro personal recebe NOT_FOUND.
 * - Membro precisa de vínculo ativo com o personal e não pode estar bloqueado.
 * - Encerrar o vínculo tira o aluno da lista do personal, sem apagar a participação.
 * - O aluno vê os grupos de que participa, mas não a lista de outros membros.
 * - Grupo arquivado não aceita membros nem comunicados novos.
 */

function toView(row: GroupRecord): GroupView {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    archived: row.archivedAt !== null,
    createdAt: row.createdAt.toISOString(),
  };
}

async function loadOwnedGroup(
  db: DbOrTx,
  trainerId: string,
  groupId: string,
): Promise<GroupRecord> {
  const group = await findGroupOwned(db, groupId, trainerId);
  if (!group) throw new AppError("NOT_FOUND", "Grupo não encontrado.");
  return group;
}

export async function listTrainerGroups(
  deps: AppDeps,
  actor: Actor,
  includeArchived = false,
): Promise<GroupView[]> {
  const trainer = await requireTrainer(deps.db, actor);
  return (await listGroupsOfTrainer(deps.db, trainer.userId, includeArchived)).map(toView);
}

export async function createGroup(
  deps: AppDeps,
  actor: Actor,
  input: GroupInput,
): Promise<GroupView> {
  const trainer = await requireTrainer(deps.db, actor);
  const row = await insertGroup(deps.db, {
    trainerId: trainer.userId,
    name: input.name,
    description: input.description,
    now: deps.clock(),
  });
  logger.info({ event: "group.created" });
  return toView(row);
}

export async function updateGroup(
  deps: AppDeps,
  actor: Actor,
  groupId: string,
  input: GroupInput,
): Promise<GroupView> {
  const trainer = await requireTrainer(deps.db, actor);
  const group = await loadOwnedGroup(deps.db, trainer.userId, groupId);
  if (group.archivedAt) throw new AppError("CONFLICT", "Este grupo está arquivado.");
  await updateGroupRow(deps.db, groupId, {
    name: input.name,
    description: input.description,
    updatedAt: deps.clock(),
  });
  const updated = await findGroup(deps.db, groupId);
  return toView(updated!);
}

export async function archiveGroup(deps: AppDeps, actor: Actor, groupId: string): Promise<void> {
  const trainer = await requireTrainer(deps.db, actor);
  const group = await loadOwnedGroup(deps.db, trainer.userId, groupId);
  if (group.archivedAt) throw new AppError("CONFLICT", "Este grupo já está arquivado.");
  const now = deps.clock();
  await updateGroupRow(deps.db, groupId, { archivedAt: now, updatedAt: now });
  logger.info({ event: "group.archived" });
}

/** Detalhe do grupo para o personal: membros elegíveis (vínculo ativo). */
export async function getTrainerGroup(
  deps: AppDeps,
  actor: Actor,
  groupId: string,
): Promise<{ group: GroupView; members: GroupMemberView[] }> {
  const trainer = await requireTrainer(deps.db, actor);
  const group = await loadOwnedGroup(deps.db, trainer.userId, groupId);
  const members = await listEligibleMembers(deps.db, groupId, trainer.userId);
  return {
    group: toView(group),
    members: members.map((member) => ({
      studentId: member.studentId,
      studentName: member.studentName,
      studentUsername: member.studentUsername,
      joinedAt: member.joinedAt.toISOString(),
      blocked: member.blocked,
    })),
  };
}

export async function addMember(
  deps: AppDeps,
  actor: Actor,
  groupId: string,
  studentId: string,
): Promise<void> {
  const trainer = await requireTrainer(deps.db, actor);
  await deps.db.transaction(async (tx) => {
    await lockUser(tx, trainer.userId);
    const group = await loadOwnedGroup(tx, trainer.userId, groupId);
    if (group.archivedAt)
      throw new AppError("CONFLICT", "Grupo arquivado não aceita novos alunos.");
    await assertTrainerCanAccessStudent(tx, trainer.userId, studentId);
    if (await isBlockedBy(tx, trainer.userId, studentId)) {
      throw new AppError("FORBIDDEN", "Aluno bloqueado. Desbloqueie para incluí-lo em grupos.");
    }
    if (await findActiveMember(tx, groupId, studentId)) {
      throw new AppError("CONFLICT", "Este aluno já participa do grupo.");
    }
    await insertMember(tx, { groupId, studentId, now: deps.clock() });
    logger.info({ event: "group.member_added" });
  });
}

export async function removeMember(
  deps: AppDeps,
  actor: Actor,
  groupId: string,
  studentId: string,
): Promise<void> {
  const trainer = await requireTrainer(deps.db, actor);
  await loadOwnedGroup(deps.db, trainer.userId, groupId);
  const ended = await endMembership(deps.db, groupId, studentId, "trainer", deps.clock());
  if (!ended) throw new AppError("NOT_FOUND", "Aluno não participa deste grupo.");
  logger.info({ event: "group.member_removed" });
}

/** Grupos do aluno. Mostra o nome do personal, não a lista de outros membros. */
export async function listStudentGroups(deps: AppDeps, actor: Actor): Promise<StudentGroupView[]> {
  const user = requireAuthenticated(actor);
  const rows = await listStudentMemberships(deps.db, user.userId);
  return rows.map((row) => ({
    groupId: row.groupId,
    groupName: row.groupName,
    trainerName: row.trainerName,
    archived: row.archivedAt !== null,
    notifyAnnouncements: row.notifyAnnouncements,
    joinedAt: row.joinedAt.toISOString(),
  }));
}

export async function leaveGroup(deps: AppDeps, actor: Actor, groupId: string): Promise<void> {
  const user = requireAuthenticated(actor);
  const ended = await endMembership(deps.db, groupId, user.userId, "student", deps.clock());
  if (!ended) throw new AppError("NOT_FOUND", "Grupo não encontrado.");
  logger.info({ event: "group.member_left" });
}

/** Preferência de notificação: não oculta o comunicado na área do grupo. */
export async function setNotifyForStudent(
  deps: AppDeps,
  actor: Actor,
  groupId: string,
  value: boolean,
): Promise<void> {
  const user = requireAuthenticated(actor);
  const updated = await setNotifyPreference(deps.db, groupId, user.userId, value);
  if (!updated) throw new AppError("NOT_FOUND", "Grupo não encontrado.");
}

export async function postAnnouncement(
  deps: AppDeps,
  actor: Actor,
  groupId: string,
  body: string,
): Promise<AnnouncementView> {
  const trainer = await requireTrainer(deps.db, actor);
  const group = await loadOwnedGroup(deps.db, trainer.userId, groupId);
  if (group.archivedAt) throw new AppError("CONFLICT", "Grupo arquivado não recebe comunicados.");
  const row = await insertAnnouncement(deps.db, {
    groupId,
    trainerId: trainer.userId,
    body,
    now: deps.clock(),
  });
  logger.info({ event: "group.announcement_posted" });
  return { id: row.id, body: row.body, createdAt: row.createdAt.toISOString() };
}

/** Comunicados: personal dono do grupo ou aluno membro ativo. Outros recebem NOT_FOUND. */
export async function listGroupAnnouncements(
  deps: AppDeps,
  actor: Actor,
  groupId: string,
): Promise<AnnouncementView[]> {
  const user = requireAuthenticated(actor);
  const owned = await findGroupOwned(deps.db, groupId, user.userId);
  const member = owned ? undefined : await findActiveMember(deps.db, groupId, user.userId);
  if (!owned && !member) throw new AppError("NOT_FOUND", "Grupo não encontrado.");
  const rows = await listAnnouncements(deps.db, groupId);
  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  }));
}
