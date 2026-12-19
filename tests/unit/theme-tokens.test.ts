import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { redCore, redCoreProportion } from "@/ui/theme/tokens";

const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");

/** Lê o valor de uma variável --rc-* declarada em globals.css. */
function cssValue(name: string): string {
  const match = css.match(new RegExp(`--rc-${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!match?.[1]) {
    throw new Error(`variável --rc-${name} não encontrada em globals.css`);
  }
  return match[1].toUpperCase();
}

describe("tokens RED CORE", () => {
  it.each(["black", "red", "white"] as const)(
    "%s em globals.css coincide com tokens.ts",
    (name) => {
      expect(cssValue(name)).toBe(redCore[name].toUpperCase());
    },
  );

  it("mantém a paleta oficial", () => {
    expect(redCore).toEqual({ black: "#151515", red: "#D71920", white: "#FFFFFF" });
  });

  it("soma 100% na proporção de referência", () => {
    const total = Object.values(redCoreProportion).reduce((sum, value) => sum + value, 0);

    expect(total).toBe(100);
    expect(redCoreProportion).toEqual({ black: 60, red: 25, white: 15 });
  });

  it("usa o vermelho como primário e anel de foco", () => {
    expect(css).toMatch(/--primary:\s*var\(--rc-red\)/);
    expect(css).toMatch(/--ring:\s*var\(--rc-red\)/);
  });
});
