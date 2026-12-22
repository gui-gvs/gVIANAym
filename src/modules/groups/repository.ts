import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import {
  blocks,
  groupAnnouncements,
  groupMembers,
  groups,
  relationships,
  users,
} from "@/db/schema";

/** Único ponto de acesso às tabelas de grupos, membros e comunicados (ARQUITETURA §4.2). */

export type GroupRecord = typeof groups.$inferSelect;
export type MemberRecord = typeof groupMembers.$inferSelect;

export async function findGroupOwned(
  db: DbOrTx,
  groupId: string,
  trainerId: string,
): Promise<GroupRecord | undefined> {
  const [row] = await db
    .select()
    .from(groups)
    .where(and(eq(groups.id, groupId), eq(groups.trainerId, trainerId)))
    .limit(1);
  return row;
}

export async function findGroup(db: DbOrTx, groupId: string): Promise<GroupRecord | undefined> {
  const [row] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  return row;
}

export async function listGroupsOfTrainer(db: DbOrTx, trainerId: string, includeArchived: boolean) {
  return db
    .select()
    .from(groups)
    .where(
      and(eq(groups.trainerId, trainerId), includeArchived ? undefined : isNull(groups.archivedAt)),
    )
    .orderBy(asc(groups.name));
}

export async function insertGroup(
  db: DbOrTx,
  values: { trainerId: string; name: string; description: string | null; now: Date },
): Promise<GroupRecord> {
  const [row] = await db
    .insert(groups)
    .values({
      trainerId: values.trainerId,
      name: values.name,
      description: values.description,
      createdAt: values.now,
      updatedAt: values.now,
    })
    .returning();
  if (!row) throw new Error("insert de grupo sem retorno");
  return row;
}

export async function updateGroupRow(
  db: DbOrTx,
  groupId: string,
  values: Partial<typeof groups.$inferInsert>,
): Promise<void> {
  await db.update(groups).set(values).where(eq(groups.id, groupId));
}

export async function findActiveMember(
  db: DbOrTx,
  groupId: string,
  studentId: string,
): Promise<MemberRecord | undefined> {
  const [row] = await db
    .select()
    .from(groupMembers)
    .where(
      and(
        eq(groupMembers.groupId, groupId),
        eq(groupMembers.studentId, studentId),
        isNull(groupMembers.leftAt),
      ),
    )
    .limit(1);
  return row;
}

export async function insertMember(
  db: DbOrTx,
  values: { groupId: string; studentId: string; now: Date },
): Promise<MemberRecord> {
  const [row] = await db
    .insert(groupMembers)
    .values({ groupId: values.groupId, studentId: values.studentId, joinedAt: values.now })
    .returning();
  if (!row) throw new Error("insert de membro sem retorno");
  return row;
}

export async function endMembership(
  db: DbOrTx,
  groupId: string,
  studentId: string,
  by: "trainer" | "student",
  now: Date,
): Promise<boolean> {
  const rows = await db
    .update(groupMembers)
    .set({ leftAt: now, leftBy: by })
    .where(
      and(
        eq(groupMembers.groupId, groupId),
        eq(groupMembers.studentId, studentId),
        isNull(groupMembers.leftAt),
      ),
    )
    .returning({ id: groupMembers.id });
  return rows.length > 0;
}

export async function setNotifyPreference(
  db: DbOrTx,
  groupId: string,
  studentId: string,
  value: boolean,
): Promise<boolean> {
  const rows = await db
    .update(groupMembers)
    .set({ notifyAnnouncements: value })
    .where(
      and(
        eq(groupMembers.groupId, groupId),
        eq(groupMembers.studentId, studentId),
        isNull(groupMembers.leftAt),
      ),
    )
    .returning({ id: groupMembers.id });
  return rows.length > 0;
}

/**
 * Membros ativos cujo vínculo com o personal ainda está ativo. Quem encerrou o
 * vínculo sai da lista do personal, mesmo que continue no grupo (REQUISITOS §18, regra 7).
 */
export async function listEligibleMembers(db: DbOrTx, groupId: string, trainerId: string) {
  return db
    .select({
      studentId: groupMembers.studentId,
      studentName: users.fullName,
      studentUsername: users.username,
      joinedAt: groupMembers.joinedAt,
      blocked: sql<boolean>`EXISTS (
        SELECT 1 FROM ${blocks} b
        WHERE b.trainer_id = ${trainerId} AND b.student_id = ${groupMembers.studentId}
          AND b.unblocked_at IS NULL)`,
    })
    .from(groupMembers)
    .innerJoin(users, eq(users.id, groupMembers.studentId))
    .innerJoin(
      relationships,
      and(
        eq(relationships.studentId, groupMembers.studentId),
        eq(relationships.trainerId, trainerId),
        eq(relationships.status, "active"),
      ),
    )
    .where(and(eq(groupMembers.groupId, groupId), isNull(groupMembers.leftAt)))
    .orderBy(asc(users.fullName));
}

/** Membros ativos do grupo, sem filtro de vínculo (uso interno, por exemplo na atribuição). */
export async function listActiveMemberIds(db: DbOrTx, groupId: string): Promise<string[]> {
  const rows = await db
    .select({ studentId: groupMembers.studentId })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), isNull(groupMembers.leftAt)))
    .orderBy(asc(groupMembers.joinedAt));
  return rows.map((row) => row.studentId);
}

/** Grupos em que o aluno é membro ativo. Não expõe a lista de outros membros. */
export async function listStudentMemberships(db: DbOrTx, studentId: string) {
  return db
    .select({
      groupId: groups.id,
      groupName: groups.name,
      archivedAt: groups.archivedAt,
      trainerId: groups.trainerId,
      trainerName: users.fullName,
      notifyAnnouncements: groupMembers.notifyAnnouncements,
      joinedAt: groupMembers.joinedAt,
    })
    .from(groupMembers)
    .innerJoin(groups, eq(groups.id, groupMembers.groupId))
    .innerJoin(users, eq(users.id, groups.trainerId))
    .where(and(eq(groupMembers.studentId, studentId), isNull(groupMembers.leftAt)))
    .orderBy(asc(groups.name));
}

export async function insertAnnouncement(
  db: DbOrTx,
  values: { groupId: string; trainerId: string; body: string; now: Date },
) {
  const [row] = await db
    .insert(groupAnnouncements)
    .values({
      groupId: values.groupId,
      trainerId: values.trainerId,
      body: values.body,
      createdAt: values.now,
    })
    .returning();
  if (!row) throw new Error("insert de comunicado sem retorno");
  return row;
}

export async function listAnnouncements(db: DbOrTx, groupId: string, limit = 100) {
  return db
    .select({
      id: groupAnnouncements.id,
      body: groupAnnouncements.body,
      createdAt: groupAnnouncements.createdAt,
    })
    .from(groupAnnouncements)
    .where(eq(groupAnnouncements.groupId, groupId))
    .orderBy(desc(groupAnnouncements.createdAt))
    .limit(limit);
}

/** Encerra as participações do aluno nos grupos do personal (vínculo encerrado). */
export async function endMembershipsOfPair(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
  by: "trainer" | "student",
  now: Date,
): Promise<void> {
  await db
    .update(groupMembers)
    .set({ leftAt: now, leftBy: by })
    .where(
      and(
        isNull(groupMembers.leftAt),
        eq(groupMembers.studentId, studentId),
        sql`${groupMembers.groupId} IN (SELECT id FROM ${groups} WHERE trainer_id = ${trainerId})`,
      ),
    );
}
