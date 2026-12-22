/**
 * Regras de programação e execução (REQUISITOS §10, §11). Funções puras, sem banco.
 *
 * Datas são calendário no fuso de `TIME_ZONE` (ADR-0017 e ADR-0018), no formato AAAA-MM-DD.
 * A comparação entre datas é lexicográfica, o que funciona para AAAA-MM-DD.
 */

/** Data de hoje no calendário do Brasil (America/Sao_Paulo, ADR-0017). */

export function todayInTimeZone(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Fuso do calendário de programação (ADR-0017 seção 2.7). */
export const TIME_ZONE = "America/Sao_Paulo";
/** Janela do início flexível (REQUISITOS §10). */
export const FLEXIBLE_WINDOW_DAYS = 7;

export type AssignmentStatus = "scheduled" | "in_progress" | "completed" | "not_done";

export interface ScheduleFields {
  scheduleKind: "fixed_period" | "flexible_start";
  periodStart: string;
  periodEnd: string;
  chosenStartDate: string | null;
  status: AssignmentStatus;
}

/** Estado exibido ao aluno e ao personal. "pending" é derivado da data, não gravado. */
export type DisplayStatus =
  "awaiting_start_choice" | "scheduled" | "pending" | "in_progress" | "completed" | "not_done";

/** Primeiro dia em que o treino pode ser iniciado. */
export function opensOn(assignment: ScheduleFields): string | null {
  return assignment.scheduleKind === "fixed_period"
    ? assignment.periodStart
    : assignment.chosenStartDate;
}

/**
 * Data programada. Período fixo: último dia do período. Início flexível: o dia
 * escolhido, ou o último dia da janela enquanto o aluno não escolher.
 * Pendente durante este dia; "não realizado" a partir do dia seguinte.
 */
export function dueOn(assignment: ScheduleFields): string {
  if (assignment.scheduleKind === "fixed_period") return assignment.periodEnd;
  return assignment.chosenStartDate ?? assignment.periodEnd;
}

export function displayStatus(assignment: ScheduleFields, today: string): DisplayStatus {
  if (assignment.status === "in_progress") return "in_progress";
  if (assignment.status === "completed") return "completed";
  if (assignment.status === "not_done") return "not_done";

  const opens = opensOn(assignment);
  if (opens === null) {
    // Janela flexível sem escolha: depois da janela, não há mais como começar.
    return today > assignment.periodEnd ? "not_done" : "awaiting_start_choice";
  }
  if (today < opens) return "scheduled";
  if (today <= dueOn(assignment)) return "pending";
  return "not_done";
}

/** Pode começar a execução agora? Só com o treino pendente e ainda não iniciado. */
export function canStartExecution(assignment: ScheduleFields, today: string): boolean {
  return assignment.status === "scheduled" && displayStatus(assignment, today) === "pending";
}

/** Atribuição programada que passou da data sem ser iniciada vira "não realizado". */
export function isExpired(assignment: ScheduleFields, today: string): boolean {
  return assignment.status === "scheduled" && displayStatus(assignment, today) === "not_done";
}

/** Escolha do início (início flexível), uma única vez, dentro da janela e não no passado. */
export function validateStartChoice(
  assignment: ScheduleFields,
  date: string,
  today: string,
): string | null {
  if (assignment.scheduleKind !== "flexible_start") {
    return "Este treino tem período fixo. O início é definido pelo personal.";
  }
  if (assignment.chosenStartDate !== null) {
    return "O início já foi escolhido. Para mudar, peça ao personal.";
  }
  if (assignment.status !== "scheduled") return "Este treino não pode mais ser iniciado.";
  if (date < today) return "A data escolhida já passou.";
  if (date < assignment.periodStart || date > assignment.periodEnd) {
    return "Escolha uma data dentro da janela de 7 dias.";
  }
  return null;
}

export interface ExecutionTiming {
  startedAt: Date;
  pausedAt: Date | null;
  pausedMs: number;
  finishedAt: Date | null;
}

/**
 * Tempo de treino em segundos, sem as pausas. Calculado no servidor: o cliente
 * só exibe o valor. Enquanto pausado, o tempo não cresce.
 */
export function activeSeconds(timing: ExecutionTiming, now: Date): number {
  const end = timing.finishedAt ?? now;
  const pausedNow =
    timing.pausedAt !== null && timing.finishedAt === null
      ? end.getTime() - timing.pausedAt.getTime()
      : 0;
  const activeMs = end.getTime() - timing.startedAt.getTime() - timing.pausedMs - pausedNow;
  return Math.max(0, Math.floor(activeMs / 1000));
}
