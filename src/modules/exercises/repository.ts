import { and, desc, eq, exists, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { exerciseAuthorizations, exercises, trainers, users } from "@/db/schema";
import type { MuscleGroup } from "@/shared/contracts/exercises";

/**
 * Único ponto de acesso às tabelas de exercícios e autorizações (ARQUITETURA §4.2).
 */

export type ExerciseRecord = typeof exercises.$inferSelect;

export async function findExercise(db: DbOrTx, id: string): Promise<ExerciseRecord | undefined> {
  const [row] = await db.select().from(exercises).where(eq(exercises.id, id)).limit(1);
  return row;
}

/** Condição: exercício visível para o personal (central, próprio, ou com autorização ativa). */
export function visibleToTrainer(trainerId: string): SQL {
  return or(
    eq(exercises.scope, "central"),
    eq(exercises.ownerTrainerId, trainerId),
    exists(
      sql`(select 1 from ${exerciseAuthorizations} a
        where a.exercise_id = ${exercises.id}
          and a.grantee_trainer_id = ${trainerId}
          and a.revoked_at is null)`,
    ),
  ) as SQL;
}

export async function listVisibleExercises(
  db: DbOrTx,
  trainerId: string,
  filters: { group?: MuscleGroup; scope?: "central" | "private"; q?: string },
): Promise<ExerciseRecord[]> {
  const conditions: SQL[] = [isNull(exercises.archivedAt), visibleToTrainer(trainerId)];
  if (filters.group) conditions.push(eq(exercises.muscleGroup, filters.group));
  if (filters.scope) conditions.push(eq(exercises.scope, filters.scope));
  if (filters.q) conditions.push(ilike(exercises.name, `%${filters.q.replace(/[%_]/g, "\\$&")}%`));

  return db
    .select()
    .from(exercises)
    .where(and(...conditions))
    .orderBy(exercises.scope, exercises.name)
    .limit(500);
}

export async function insertExercise(
  db: DbOrTx,
  values: typeof exercises.$inferInsert,
): Promise<ExerciseRecord> {
  const [row] = await db.insert(exercises).values(values).returning();
  if (!row) throw new Error("Falha ao criar exercício.");
  return row;
}

export async function updateExerciseRow(
  db: DbOrTx,
  id: string,
  values: Partial<typeof exercises.$inferInsert>,
): Promise<ExerciseRecord | undefined> {
  const [row] = await db.update(exercises).set(values).where(eq(exercises.id, id)).returning();
  return row;
}

export async function findActiveGrant(db: DbOrTx, exerciseId: string, granteeTrainerId: string) {
  const [row] = await db
    .select()
    .from(exerciseAuthorizations)
    .where(
      and(
        eq(exerciseAuthorizations.exerciseId, exerciseId),
        eq(exerciseAuthorizations.granteeTrainerId, granteeTrainerId),
        isNull(exerciseAuthorizations.revokedAt),
      ),
    )
    .limit(1);
  return row;
}

export async function insertGrant(
  db: DbOrTx,
  values: { exerciseId: string; granteeTrainerId: string; now: Date },
): Promise<void> {
  await db.insert(exerciseAuthorizations).values({
    exerciseId: values.exerciseId,
    granteeTrainerId: values.granteeTrainerId,
    grantedAt: values.now,
  });
}

export async function revokeGrant(
  db: DbOrTx,
  exerciseId: string,
  granteeTrainerId: string,
  now: Date,
): Promise<boolean> {
  const rows = await db
    .update(exerciseAuthorizations)
    .set({ revokedAt: now })
    .where(
      and(
        eq(exerciseAuthorizations.exerciseId, exerciseId),
        eq(exerciseAuthorizations.granteeTrainerId, granteeTrainerId),
        isNull(exerciseAuthorizations.revokedAt),
      ),
    )
    .returning({ id: exerciseAuthorizations.id });
  return rows.length === 1;
}

export async function listActiveGrants(db: DbOrTx, exerciseId: string) {
  return db
    .select({
      granteeTrainerId: exerciseAuthorizations.granteeTrainerId,
      granteeName: users.fullName,
      granteeUsername: users.username,
      grantedAt: exerciseAuthorizations.grantedAt,
    })
    .from(exerciseAuthorizations)
    .innerJoin(users, eq(users.id, exerciseAuthorizations.granteeTrainerId))
    .where(
      and(
        eq(exerciseAuthorizations.exerciseId, exerciseId),
        isNull(exerciseAuthorizations.revokedAt),
      ),
    )
    .orderBy(desc(exerciseAuthorizations.grantedAt));
}

/** Procura um personal habilitado pelo usuário (sem distinguir maiúsculas). */
export async function findTrainerByUsername(db: DbOrTx, username: string) {
  const [row] = await db
    .select({ id: users.id, fullName: users.fullName, username: users.username })
    .from(users)
    .innerJoin(trainers, eq(trainers.userId, users.id))
    .where(sql`lower(${users.username}) = ${username.toLowerCase()}`)
    .limit(1);
  return row;
}
