import { describe, expect, it } from "vitest";
import {
  activeSeconds,
  canStartExecution,
  displayStatus,
  dueOn,
  isExpired,
  validateStartChoice,
  type ScheduleFields,
} from "@/modules/workouts/schedule";
import { todayInTimeZone } from "@/modules/workouts/schedule";

const fixed: ScheduleFields = {
  scheduleKind: "fixed_period",
  periodStart: "2026-12-21",
  periodEnd: "2026-12-27",
  chosenStartDate: null,
  status: "scheduled",
};

const flexible: ScheduleFields = {
  scheduleKind: "flexible_start",
  periodStart: "2026-12-21",
  periodEnd: "2026-12-27",
  chosenStartDate: null,
  status: "scheduled",
};

describe("status de programação", () => {
  it("período fixo: programado antes do início, pendente até o último dia, não realizado depois", () => {
    expect(displayStatus(fixed, "2026-12-20")).toBe("scheduled");
    expect(displayStatus(fixed, "2026-12-21")).toBe("pending");
    expect(displayStatus(fixed, "2026-12-27")).toBe("pending");
    expect(displayStatus(fixed, "2026-12-28")).toBe("not_done");
    expect(dueOn(fixed)).toBe("2026-12-27");
  });

  it("início flexível: aguarda escolha; após a escolha, pendente só no dia escolhido", () => {
    expect(displayStatus(flexible, "2026-12-22")).toBe("awaiting_start_choice");
    const chosen = { ...flexible, chosenStartDate: "2026-12-23" };
    expect(displayStatus(chosen, "2026-12-22")).toBe("scheduled");
    expect(displayStatus(chosen, "2026-12-23")).toBe("pending");
    expect(displayStatus(chosen, "2026-12-24")).toBe("not_done");
  });

  it("janela flexível sem escolha vira não realizada depois da janela", () => {
    expect(displayStatus(flexible, "2026-12-27")).toBe("awaiting_start_choice");
    expect(displayStatus(flexible, "2026-12-28")).toBe("not_done");
  });

  it("só começa quando pendente e ainda programado; expira sem início", () => {
    expect(canStartExecution(fixed, "2026-12-20")).toBe(false);
    expect(canStartExecution(fixed, "2026-12-21")).toBe(true);
    expect(canStartExecution({ ...fixed, status: "in_progress" }, "2026-12-21")).toBe(false);
    expect(isExpired(fixed, "2026-12-28")).toBe(true);
    expect(isExpired({ ...fixed, status: "completed" }, "2026-12-28")).toBe(false);
  });
});

describe("escolha do início", () => {
  it("aceita uma vez, dentro da janela e não no passado", () => {
    expect(validateStartChoice(flexible, "2026-12-23", "2026-12-22")).toBeNull();
    expect(validateStartChoice(flexible, "2026-12-22", "2026-12-22")).toBeNull();
    expect(validateStartChoice(flexible, "2026-12-21", "2026-12-22")).toMatch(/passou/);
    expect(validateStartChoice(flexible, "2026-12-29", "2026-12-22")).toMatch(/janela/);
    expect(
      validateStartChoice(
        { ...flexible, chosenStartDate: "2026-12-23" },
        "2026-12-24",
        "2026-12-22",
      ),
    ).toMatch(/já foi/);
    expect(validateStartChoice(fixed, "2026-12-23", "2026-12-22")).toMatch(/período fixo/);
  });
});

describe("fuso de America/Sao_Paulo", () => {
  it("a virada do dia segue o calendário de Brasília, não UTC", () => {
    // 02:30 UTC de 22/12 ainda é 23:30 de 21/12 em Brasília (UTC-3).
    expect(todayInTimeZone(new Date("2026-12-22T02:30:00Z"))).toBe("2026-12-21");
    // 03:00 UTC é 00:00 de 22/12 em Brasília.
    expect(todayInTimeZone(new Date("2026-12-22T03:00:00Z"))).toBe("2026-12-22");
  });
});

describe("cronômetro no servidor", () => {
  const start = new Date("2026-12-21T12:00:00Z");

  it("conta o tempo corrido sem pausa", () => {
    expect(
      activeSeconds(
        { startedAt: start, pausedAt: null, pausedMs: 0, finishedAt: null },
        new Date("2026-12-21T12:05:00Z"),
      ),
    ).toBe(300);
  });

  it("não cresce durante a pausa atual e retoma depois", () => {
    const pausedAt = new Date("2026-12-21T12:02:00Z");
    expect(
      activeSeconds(
        { startedAt: start, pausedAt, pausedMs: 0, finishedAt: null },
        new Date("2026-12-21T12:10:00Z"),
      ),
    ).toBe(120);
    // Retomou após 8 minutos de pausa: 2 min antes, mais 3 depois.
    expect(
      activeSeconds(
        { startedAt: start, pausedAt: null, pausedMs: 8 * 60_000, finishedAt: null },
        new Date("2026-12-21T12:13:00Z"),
      ),
    ).toBe(300);
  });

  it("finalizado congela o tempo, mesmo que o relógio continue", () => {
    const finishedAt = new Date("2026-12-21T12:04:00Z");
    expect(
      activeSeconds(
        { startedAt: start, pausedAt: null, pausedMs: 60_000, finishedAt },
        new Date("2026-12-21T13:00:00Z"),
      ),
    ).toBe(180);
  });
});
