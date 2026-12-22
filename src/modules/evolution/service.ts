import type { Actor } from "@/authorization/actor";
import { requireAuthenticated } from "@/authorization/actor";
import { assertTrainerCanAccessStudent, requireTrainer } from "@/authorization/policies";
import type { DbOrTx } from "@/db/client";
import type { AppDeps } from "@/shared/deps";
import type {
  MeasurementInput,
  MeasurementUpdateInput,
  MeasurementView,
} from "@/shared/contracts/evolution";
import { AppError } from "@/shared/errors/app-error";
import {
  deleteMeasurementRow,
  findMeasurement,
  insertMeasurement,
  listMeasurementsOfStudent,
  updateMeasurementRow,
  type MeasurementRecord,
} from "@/modules/evolution/repository";

/**
 * Evolução e medidas corporais (REQUISITOS §14, §18).
 *
 * - O aluno registra, altera e remove as próprias medidas, quando quiser.
 * - O personal lê as medidas do aluno somente com vínculo ativo.
 * - Encerrar o vínculo não apaga nada: o aluno mantém os registros.
 * - Não há campo de último acesso nem status online.
 */

const FIELDS = ["weightKg", "heightCm", "chestCm", "waistCm", "hipCm", "armCm", "thighCm"] as const;

type MeasureField = (typeof FIELDS)[number];

const numberOrNull = (value: string | null): number | null =>
  value === null ? null : Number(value);

function toView(row: MeasurementRecord): MeasurementView {
  return {
    id: row.id,
    recordedOn: row.recordedOn,
    weightKg: numberOrNull(row.weightKg),
    heightCm: numberOrNull(row.heightCm),
    chestCm: numberOrNull(row.chestCm),
    waistCm: numberOrNull(row.waistCm),
    hipCm: numberOrNull(row.hipCm),
    armCm: numberOrNull(row.armCm),
    thighCm: numberOrNull(row.thighCm),
  };
}

/** Converte um valor da entrada para o formato numeric do banco. */
function dbValue(value: number | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  return value === null ? null : String(value);
}

function emptyMeasurement(values: Partial<Record<MeasureField, number | null>>): boolean {
  return FIELDS.every((field) => values[field] === null || values[field] === undefined);
}

async function loadOwned(db: DbOrTx, studentId: string, id: string): Promise<MeasurementRecord> {
  const row = await findMeasurement(db, id);
  if (!row || row.studentId !== studentId) {
    throw new AppError("NOT_FOUND", "Medida não encontrada.");
  }
  return row;
}

/** Medidas do próprio aluno, da mais recente para a mais antiga. */
export async function listMyMeasurements(deps: AppDeps, actor: Actor): Promise<MeasurementView[]> {
  const ator = requireAuthenticated(actor);
  const rows = await listMeasurementsOfStudent(deps.db, ator.userId);
  return rows.map(toView);
}

/** Registra uma nova medida do próprio aluno. */
export async function createMeasurement(
  deps: AppDeps,
  actor: Actor,
  input: MeasurementInput,
): Promise<MeasurementView> {
  const ator = requireAuthenticated(actor);
  const row = await insertMeasurement(deps.db, {
    studentId: ator.userId,
    recordedOn: input.recordedOn,
    weightKg: dbValue(input.weightKg),
    heightCm: dbValue(input.heightCm),
    chestCm: dbValue(input.chestCm),
    waistCm: dbValue(input.waistCm),
    hipCm: dbValue(input.hipCm),
    armCm: dbValue(input.armCm),
    thighCm: dbValue(input.thighCm),
  });
  return toView(row);
}

/** Altera uma medida do próprio aluno. */
export async function updateMeasurement(
  deps: AppDeps,
  actor: Actor,
  id: string,
  input: MeasurementUpdateInput,
): Promise<MeasurementView> {
  const ator = requireAuthenticated(actor);
  const current = await loadOwned(deps.db, ator.userId, id);

  const merged = Object.fromEntries(
    FIELDS.map((field) => [
      field,
      input[field] !== undefined ? input[field] : numberOrNull(current[field]),
    ]),
  ) as Partial<Record<MeasureField, number | null>>;
  if (emptyMeasurement(merged)) {
    throw new AppError("VALIDATION_ERROR", "A medida precisa ter pelo menos um valor.");
  }

  const row = await updateMeasurementRow(deps.db, id, {
    recordedOn: input.recordedOn ?? current.recordedOn,
    weightKg: dbValue(merged.weightKg),
    heightCm: dbValue(merged.heightCm),
    chestCm: dbValue(merged.chestCm),
    waistCm: dbValue(merged.waistCm),
    hipCm: dbValue(merged.hipCm),
    armCm: dbValue(merged.armCm),
    thighCm: dbValue(merged.thighCm),
    updatedAt: deps.clock(),
  });
  return toView(row);
}

/** Remove uma medida do próprio aluno (registro enganoso ou digitado errado). */
export async function deleteMeasurement(deps: AppDeps, actor: Actor, id: string): Promise<void> {
  const ator = requireAuthenticated(actor);
  await loadOwned(deps.db, ator.userId, id);
  await deleteMeasurementRow(deps.db, id);
}

/** Medidas de um aluno, visíveis ao personal somente com vínculo ativo (REQUISITOS §18, regra 2). */
export async function listStudentMeasurements(
  deps: AppDeps,
  actor: Actor,
  studentId: string,
): Promise<MeasurementView[]> {
  const ator = await requireTrainer(deps.db, actor);
  await assertTrainerCanAccessStudent(deps.db, ator.userId, studentId);
  const rows = await listMeasurementsOfStudent(deps.db, studentId);
  return rows.map(toView);
}
