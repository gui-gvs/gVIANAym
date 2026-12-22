import { desc, eq } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { measurements } from "@/db/schema";

export type MeasurementRecord = typeof measurements.$inferSelect;

export async function findMeasurement(
  db: DbOrTx,
  id: string,
): Promise<MeasurementRecord | undefined> {
  const [row] = await db.select().from(measurements).where(eq(measurements.id, id)).limit(1);
  return row;
}

export async function insertMeasurement(
  db: DbOrTx,
  values: typeof measurements.$inferInsert,
): Promise<MeasurementRecord> {
  const [row] = await db.insert(measurements).values(values).returning();
  if (!row) throw new Error("medida não registrada");
  return row;
}

export async function updateMeasurementRow(
  db: DbOrTx,
  id: string,
  values: Partial<typeof measurements.$inferInsert>,
): Promise<MeasurementRecord> {
  const [row] = await db
    .update(measurements)
    .set(values)
    .where(eq(measurements.id, id))
    .returning();
  if (!row) throw new Error("medida não encontrada");
  return row;
}

export async function deleteMeasurementRow(db: DbOrTx, id: string): Promise<void> {
  await db.delete(measurements).where(eq(measurements.id, id));
}

export async function listMeasurementsOfStudent(
  db: DbOrTx,
  studentId: string,
): Promise<MeasurementRecord[]> {
  return db
    .select()
    .from(measurements)
    .where(eq(measurements.studentId, studentId))
    .orderBy(desc(measurements.recordedOn), desc(measurements.createdAt));
}
