/** Chaves do TanStack Query da área de vínculos. */
export const relationshipKeys = {
  trainerStudents: ["trainer", "students"] as const,
  studentTrainers: ["student", "trainers"] as const,
};

/** Data e hora em pt-BR, no fuso do navegador. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}
