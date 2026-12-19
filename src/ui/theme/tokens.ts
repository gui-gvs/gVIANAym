/**
 * Tokens RED CORE — identidade visual do gVIANAym.
 *
 * Fonte: AGENTS-gVIANAym.md §3 e requisitos §2.1.
 * Proporção de referência: 60% preto, 25% vermelho, 15% branco.
 *
 * Estes valores precisam estar em sincronia com `src/app/globals.css`
 * (variáveis `--rc-*`). O teste `tests/unit/theme-tokens.test.ts` verifica isso.
 */
export const redCore = {
  black: "#151515",
  red: "#D71920",
  white: "#FFFFFF",
} as const;

export type RedCoreColor = keyof typeof redCore;

/** Proporção visual de referência, em percentual. */
export const redCoreProportion = {
  black: 60,
  red: 25,
  white: 15,
} as const satisfies Record<RedCoreColor, number>;

/**
 * Cores de gráfico. Vermelho é a série principal (AGENTS §3).
 * Os tons intermediários são derivados do branco com transparência e são
 * provisórios até a extração dos valores da Base44 (ARQUITETURA.md §8).
 */
export const chartColors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;
