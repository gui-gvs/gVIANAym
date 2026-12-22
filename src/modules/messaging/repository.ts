import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { messages, notes, relationships } from "@/db/schema";

export type MessageRecord = typeof messages.$inferSelect;
export type NoteRecord = typeof notes.$inferSelect;

export async function insertMessage(
  db: DbOrTx,
  values: typeof messages.$inferInsert,
): Promise<MessageRecord> {
  const [row] = await db.insert(messages).values(values).returning();
  if (!row) throw new Error("mensagem não registrada");
  return row;
}

/** Últimas mensagens de um par, em ordem cronológica. */
export async function listThreadMessages(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
  limit: number,
): Promise<MessageRecord[]> {
  const rows = await db
    .select()
    .from(messages)
    .where(and(eq(messages.trainerId, trainerId), eq(messages.studentId, studentId)))
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(limit);
  return rows.reverse();
}

/** Última mensagem de cada par informado. */
export async function lastMessagesByPair(
  db: DbOrTx,
  pairs: Array<{ trainerId: string; studentId: string }>,
): Promise<Map<string, MessageRecord>> {
  const result = new Map<string, MessageRecord>();
  if (pairs.length === 0) return result;
  const trainerIds = [...new Set(pairs.map((p) => p.trainerId))];
  const studentIds = [...new Set(pairs.map((p) => p.studentId))];
  const rows = await db
    .select()
    .from(messages)
    .where(and(inArray(messages.trainerId, trainerIds), inArray(messages.studentId, studentIds)))
    .orderBy(desc(messages.createdAt), desc(messages.id));
  for (const row of rows) {
    const key = `${row.trainerId}:${row.studentId}`;
    if (!result.has(key)) result.set(key, row);
  }
  return result;
}

/** Todos os personais que já tiveram vínculo com o aluno, ativo ou encerrado. */
export async function listTrainersEverLinked(db: DbOrTx, studentId: string) {
  return db
    .selectDistinct({ trainerId: relationships.trainerId })
    .from(relationships)
    .where(eq(relationships.studentId, studentId));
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

export async function findNote(db: DbOrTx, id: string): Promise<NoteRecord | undefined> {
  const [row] = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
  return row;
}

export async function insertNote(
  db: DbOrTx,
  values: typeof notes.$inferInsert,
): Promise<NoteRecord> {
  const [row] = await db.insert(notes).values(values).returning();
  if (!row) throw new Error("anotação não registrada");
  return row;
}

export async function updateNoteRow(
  db: DbOrTx,
  id: string,
  values: Partial<typeof notes.$inferInsert>,
): Promise<NoteRecord> {
  const [row] = await db.update(notes).set(values).where(eq(notes.id, id)).returning();
  if (!row) throw new Error("anotação não encontrada");
  return row;
}

/** Anotações do personal sobre o aluno (somente as do próprio autor). */
export async function listTrainerNotes(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
): Promise<NoteRecord[]> {
  return db
    .select()
    .from(notes)
    .where(
      and(eq(notes.trainerId, trainerId), eq(notes.studentId, studentId), isNull(notes.archivedAt)),
    )
    .orderBy(desc(notes.createdAt));
}

/** Anotações destinadas ao aluno por qualquer personal com quem ele teve vínculo. */
export async function listNotesForStudent(
  db: DbOrTx,
  studentId: string,
  trainerIds: string[],
): Promise<NoteRecord[]> {
  if (trainerIds.length === 0) return [];
  return db
    .select()
    .from(notes)
    .where(
      and(
        eq(notes.studentId, studentId),
        inArray(notes.trainerId, trainerIds),
        eq(notes.visibility, "student"),
        isNull(notes.archivedAt),
      ),
    )
    .orderBy(desc(notes.createdAt));
}
