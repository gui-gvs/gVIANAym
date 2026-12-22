/** Chaves do TanStack Query da área de treinos. */
export const workoutKeys = {
  list: ["workouts"] as const,
  detail: (id: string) => ["workouts", id] as const,
  assignments: ["assignments"] as const,
  studentAssignments: ["me", "assignments"] as const,
};

/** Data de hoje no calendário local do navegador, no formato AAAA-MM-DD. */
export function todayIso(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Soma dias a uma data AAAA-MM-DD. */
export function addDaysIso(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00`);
  date.setDate(date.getDate() + days);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** AAAA-MM-DD para DD/MM/AAAA (pt-BR). */
export function formatDay(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

export const scheduleLabels = {
  fixed_period: "Período fixo",
  flexible_start: "Início flexível (até 7 dias)",
} as const;

export const assignmentStatusLabels = {
  scheduled: "Programado",
  in_progress: "Em andamento",
  completed: "Realizado",
  not_done: "Não realizado",
} as const;
