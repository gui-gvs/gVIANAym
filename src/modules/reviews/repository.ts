import { and, desc, eq, isNull } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { reviews } from "@/db/schema";

export type ReviewRecord = typeof reviews.$inferSelect;

export async function findReview(db: DbOrTx, id: string): Promise<ReviewRecord | undefined> {
  const [row] = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
  return row;
}

/** Avaliação existente do par, inclusive se já foi removida (o par fica ocupado). */
export async function findReviewOfPair(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
): Promise<ReviewRecord | undefined> {
  const [row] = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.trainerId, trainerId), eq(reviews.studentId, studentId)))
    .limit(1);
  return row;
}

export async function insertReview(
  db: DbOrTx,
  values: typeof reviews.$inferInsert,
): Promise<ReviewRecord> {
  const [row] = await db.insert(reviews).values(values).returning();
  if (!row) throw new Error("avaliação não registrada");
  return row;
}

export async function updateReviewRow(
  db: DbOrTx,
  id: string,
  values: Partial<typeof reviews.$inferInsert>,
): Promise<ReviewRecord> {
  const [row] = await db.update(reviews).set(values).where(eq(reviews.id, id)).returning();
  if (!row) throw new Error("avaliação não encontrada");
  return row;
}

/** Avaliações públicas (não removidas) de um personal, da mais recente para a mais antiga. */
export async function listPublicReviews(db: DbOrTx, trainerId: string): Promise<ReviewRecord[]> {
  return db
    .select()
    .from(reviews)
    .where(and(eq(reviews.trainerId, trainerId), isNull(reviews.removedAt)))
    .orderBy(desc(reviews.createdAt));
}
