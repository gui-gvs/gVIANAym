/**
 * Geração de CSV para Excel e Google Planilhas (REQUISITOS §17).
 *
 * - Separador `;` e decimal `,`, o padrão do Excel em português do Brasil.
 * - BOM UTF-8, para o Excel reconhecer os acentos.
 * - Campos que começam com `=`, `+`, `-`, `@`, tab ou CR recebem apóstrofo,
 *   para não serem executados como fórmula (proteção contra injeção de fórmula).
 */

export type CsvCell = string | number | null | undefined;

const DANGEROUS_START = /^[=+\-@\t\r]/;

function formatNumber(value: number): string {
  return String(value).replace(".", ",");
}

function escapeCell(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  let text = typeof value === "number" ? formatNumber(value) : value;
  if (typeof value === "string" && DANGEROUS_START.test(text)) text = `'${text}`;
  if (/[;"\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** Monta o CSV completo: cabeçalho, linhas e BOM. Fim de linha CRLF. */
export function toCsv(headers: string[], rows: CsvCell[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(";"));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
