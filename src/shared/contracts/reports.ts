import { z } from "zod";

/** Tipos de dados que podem ser exportados em CSV (REQUISITOS §17). */
export const studentExportKindSchema = z.enum(["workouts", "measurements", "goals", "frequency"]);

export type StudentExportKind = z.infer<typeof studentExportKindSchema>;
