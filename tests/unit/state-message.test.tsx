// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";

afterEach(() => {
  cleanup();
});

describe("estados de tela", () => {
  it("LoadingState anuncia carregamento via role=status", () => {
    render(<LoadingState />);

    const region = screen.getByTestId("state-loading");
    expect(region.getAttribute("role")).toBe("status");
    expect(region.textContent).toContain("Carregando");
  });

  it("EmptyState mostra título, descrição e ação opcional", () => {
    render(
      <EmptyState
        title="Nenhum aluno ainda"
        description="Gere um código de conexão para começar."
        action={<button type="button">Gerar código</button>}
      />,
    );

    expect(screen.getByText("Nenhum aluno ainda")).toBeTruthy();
    expect(screen.getByText("Gere um código de conexão para começar.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Gerar código" })).toBeTruthy();
  });

  it("ErrorState usa role=alert para leitores de tela", () => {
    render(<ErrorState description="Verifique sua conexão e tente de novo." />);

    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-testid")).toBe("state-error");
    expect(alert.textContent).toContain("Não foi possível carregar.");
  });
});
