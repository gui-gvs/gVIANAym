import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { blocks, connectionCodes, relationships, trainers, users } from "@/db/schema";

/**
 * Único ponto de acesso às tabelas de vínculo, código, bloqueio e personal
 * (ARQUITETURA §4.2). Serviços e políticas de autorização usam estas funções.
 */

export type RelationshipRecord = typeof relationships.$inferSelect;
export type ConnectionCodeRecord = typeof connectionCodes.$inferSelect;
export type BlockRecord = typeof blocks.$inferSelect;

export async function findTrainer(db: DbOrTx, userId: string) {
  const [row] = await db.select().from(trainers).where(eq(trainers.userId, userId)).limit(1);
  return row;
}

/** Trava a linha do usuário para serializar operações concorrentes sobre o mesmo aluno. */
export async function lockUser(db: DbOrTx, userId: string): Promise<void> {
  await db.execute(sql`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`);
}

export async function findUserPublicName(db: DbOrTx, userId: string) {
  const [row] = await db
    .select({ id: users.id, fullName: users.fullName, username: users.username })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row;
}

export async function findActiveRelationship(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
): Promise<RelationshipRecord | undefined> {
  const [row] = await db
    .select()
    .from(relationships)
    .where(
      and(
        eq(relationships.trainerId, trainerId),
        eq(relationships.studentId, studentId),
        eq(relationships.status, "active"),
      ),
    )
    .limit(1);
  return row;
}

/** Se houve algum vínculo (ativo ou encerrado) entre o par. */
export async function hasEverBeenLinked(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: relationships.id })
    .from(relationships)
    .where(and(eq(relationships.trainerId, trainerId), eq(relationships.studentId, studentId)))
    .limit(1);
  return row !== undefined;
}

export async function findRelationshipById(
  db: DbOrTx,
  id: string,
): Promise<RelationshipRecord | undefined> {
  const [row] = await db.select().from(relationships).where(eq(relationships.id, id)).limit(1);
  return row;
}

export async function countActiveTrainersOfStudent(db: DbOrTx, studentId: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(relationships)
    .where(and(eq(relationships.studentId, studentId), eq(relationships.status, "active")));
  return row?.total ?? 0;
}

export async function insertRelationship(
  db: DbOrTx,
  values: { trainerId: string; studentId: string; now: Date },
): Promise<RelationshipRecord> {
  const [row] = await db
    .insert(relationships)
    .values({
      trainerId: values.trainerId,
      studentId: values.studentId,
      status: "active",
      startedAt: values.now,
      createdAt: values.now,
    })
    .returning();
  if (!row) throw new Error("Falha ao criar vínculo.");
  return row;
}

/** Encerra o vínculo ativo. Devolve a linha, ou `undefined` se já não estiver ativo. */
export async function endRelationshipRow(
  db: DbOrTx,
  id: string,
  endedBy: "trainer" | "student",
  now: Date,
): Promise<RelationshipRecord | undefined> {
  const [row] = await db
    .update(relationships)
    .set({ status: "ended", endedAt: now, endedBy })
    .where(and(eq(relationships.id, id), eq(relationships.status, "active")))
    .returning();
  return row;
}

export async function listActiveRelationshipsOfStudent(db: DbOrTx, studentId: string) {
  return db
    .select({
      relationshipId: relationships.id,
      trainerName: users.fullName,
      trainerUsername: users.username,
      startedAt: relationships.startedAt,
    })
    .from(relationships)
    .innerJoin(users, eq(users.id, relationships.trainerId))
    .where(and(eq(relationships.studentId, studentId), eq(relationships.status, "active")))
    .orderBy(desc(relationships.startedAt));
}

export async function listActiveRelationshipsOfTrainer(db: DbOrTx, trainerId: string) {
  return db
    .select({
      relationshipId: relationships.id,
      studentId: relationships.studentId,
      studentName: users.fullName,
      studentUsername: users.username,
      startedAt: relationships.startedAt,
    })
    .from(relationships)
    .innerJoin(users, eq(users.id, relationships.studentId))
    .where(and(eq(relationships.trainerId, trainerId), eq(relationships.status, "active")))
    .orderBy(users.fullName);
}

export async function findConnectionCodeByHash(
  db: DbOrTx,
  codeHash: string,
): Promise<ConnectionCodeRecord | undefined> {
  const [row] = await db
    .select()
    .from(connectionCodes)
    .where(eq(connectionCodes.codeHash, codeHash))
    .limit(1);
  return row;
}

export async function insertConnectionCode(
  db: DbOrTx,
  values: { trainerId: string; codeHash: string; expiresAt: Date; now: Date },
): Promise<void> {
  await db.insert(connectionCodes).values({
    trainerId: values.trainerId,
    codeHash: values.codeHash,
    expiresAt: values.expiresAt,
    createdAt: values.now,
  });
}

/**
 * Marca o código como usado somente se ainda estiver livre e dentro do prazo.
 * A condição no UPDATE torna o uso atômico: dois resgates simultâneos não passam.
 */
export async function consumeConnectionCode(
  db: DbOrTx,
  id: string,
  studentId: string,
  now: Date,
): Promise<boolean> {
  const rows = await db
    .update(connectionCodes)
    .set({ consumedAt: now, consumedByStudentId: studentId })
    .where(
      and(
        eq(connectionCodes.id, id),
        isNull(connectionCodes.consumedAt),
        gt(connectionCodes.expiresAt, now),
      ),
    )
    .returning({ id: connectionCodes.id });
  return rows.length === 1;
}

export async function findActiveBlock(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
): Promise<BlockRecord | undefined> {
  const [row] = await db
    .select()
    .from(blocks)
    .where(
      and(
        eq(blocks.trainerId, trainerId),
        eq(blocks.studentId, studentId),
        isNull(blocks.unblockedAt),
      ),
    )
    .limit(1);
  return row;
}

export async function insertBlock(
  db: DbOrTx,
  values: { trainerId: string; studentId: string; now: Date },
): Promise<BlockRecord> {
  const [row] = await db
    .insert(blocks)
    .values({
      trainerId: values.trainerId,
      studentId: values.studentId,
      blockedAt: values.now,
    })
    .returning();
  if (!row) throw new Error("Falha ao registrar bloqueio.");
  return row;
}

export async function endBlock(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
  now: Date,
): Promise<boolean> {
  const rows = await db
    .update(blocks)
    .set({ unblockedAt: now })
    .where(
      and(
        eq(blocks.trainerId, trainerId),
        eq(blocks.studentId, studentId),
        isNull(blocks.unblockedAt),
      ),
    )
    .returning({ id: blocks.id });
  return rows.length === 1;
}

export async function listActiveBlocksOfTrainer(db: DbOrTx, trainerId: string) {
  return db
    .select({
      studentId: blocks.studentId,
      studentName: users.fullName,
      studentUsername: users.username,
      blockedAt: blocks.blockedAt,
    })
    .from(blocks)
    .innerJoin(users, eq(users.id, blocks.studentId))
    .where(and(eq(blocks.trainerId, trainerId), isNull(blocks.unblockedAt)))
    .orderBy(users.fullName);
}
