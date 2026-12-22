import { and, desc, eq, or } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { goals } from "@/db/schema";

export type GoalRecord = typeof goals.$inferSelect;

export async function findGoal(db: DbOrTx, id: string): Promise<GoalRecord | undefined> {
  const [row] = await db.select().from(goals).where(eq(goals.id, id)).limit(1);
  return row;
}

export async function insertGoal(
  db: DbOrTx,
  values: typeof goals.$inferInsert,
): Promise<GoalRecord> {
  const [row] = await db.insert(goals).values(values).returning();
  if (!row) throw new Error("meta não criada");
  return row;
}

export async function updateGoalRow(
  db: DbOrTx,
  id: string,
  values: Partial<typeof goals.$inferInsert>,
): Promise<GoalRecord> {
  const [row] = await db.update(goals).set(values).where(eq(goals.id, id)).returning();
  if (!row) throw new Error("meta não encontrada");
  return row;
}

/** Metas do aluno: as pessoais dele e as que o personal criou para ele. */
export async function listGoalsOfStudent(db: DbOrTx, studentId: string): Promise<GoalRecord[]> {
  return db
    .select()
    .from(goals)
    .where(eq(goals.studentId, studentId))
    .orderBy(desc(goals.createdAt));
}

/**
 * Metas visíveis a um personal sobre um aluno: as metas que ele criou e as
 * metas dos demais personais do aluno (somente leitura), além das metas
 * pessoais que o aluno compartilhou. O chamador deve verificar o vínculo ativo.
 */
export async function listGoalsVisibleToTrainer(
  db: DbOrTx,
  trainerId: string,
  studentId: string,
): Promise<GoalRecord[]> {
  return db
    .select()
    .from(goals)
    .where(
      and(
        eq(goals.studentId, studentId),
        or(
          eq(goals.kind, "trainer"),
          and(eq(goals.kind, "personal"), eq(goals.sharedWithTrainers, true)),
        ),
      ),
    )
    .orderBy(desc(goals.createdAt));
}
