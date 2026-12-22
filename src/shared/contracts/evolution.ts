import { z } from "zod";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a data no formato AAAA-MM-DD.")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Data inválida.");

const measure = (min: number, max: number, label: string) =>
  z
    .union([
      z
        .number({ message: `${label} deve ser um número.` })
        .min(min, `${label} fora do intervalo.`)
        .max(max, `${label} fora do intervalo.`),
      z.null(),
    ])
    .optional();

/** Campos de medição. Todos opcionais, mas pelo menos um precisa ser informado. */
const measurementFields = {
  weightKg: measure(20, 400, "Peso"),
  heightCm: measure(50, 260, "Altura"),
  chestCm: measure(10, 300, "Peitoral"),
  waistCm: measure(10, 300, "Cintura"),
  hipCm: measure(10, 300, "Quadril"),
  armCm: measure(10, 300, "Braço"),
  thighCm: measure(10, 300, "Coxa"),
};

export const measurementInputSchema = z
  .object({
    recordedOn: isoDate,
    ...measurementFields,
  })
  .strict()
  .refine(
    (value) =>
      Object.entries(value).some(
        ([key, field]) => key !== "recordedOn" && field !== undefined && field !== null,
      ),
    "Informe pelo menos uma medida.",
  );

export const measurementUpdateSchema = z
  .object({
    recordedOn: isoDate.optional(),
    ...measurementFields,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Informe ao menos um campo.");

export type MeasurementInput = z.infer<typeof measurementInputSchema>;
export type MeasurementUpdateInput = z.infer<typeof measurementUpdateSchema>;

export interface MeasurementView {
  id: string;
  recordedOn: string;
  weightKg: number | null;
  heightCm: number | null;
  chestCm: number | null;
  waistCm: number | null;
  hipCm: number | null;
  armCm: number | null;
  thighCm: number | null;
}
