import { describe, expect, it } from "vitest";
import { toCsv } from "@/modules/reports/csv";

describe("CSV de relatórios (REQUISITOS §17)", () => {
  it("usa BOM, separador ponto e vírgula e quebra de linha CRLF", () => {
    const csv = toCsv(["Nome", "Nota"], [["Ana", 4.5]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toBe("\uFEFFNome;Nota\r\nAna;4,5\r\n");
  });

  it("escapa campos com separador, aspas ou quebra de linha", () => {
    const csv = toCsv(["Texto"], [['diz "oi"; tchau\nagora']]);
    expect(csv).toContain('"diz ""oi""; tchau\nagora"');
  });

  it("neutraliza fórmulas, para não executarem no Excel", () => {
    const csv = toCsv(["Valor"], [['=HYPERLINK("x")'], ["+1"], ["-2"], ["@x"], ["normal"]]);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("'+1");
    expect(csv).toContain("'-2");
    expect(csv).toContain("'@x");
    expect(csv).toContain("\r\nnormal\r\n");
  });

  it("nulos viram campo vazio", () => {
    expect(toCsv(["A", "B"], [["x", null]])).toBe("\uFEFFA;B\r\nx;\r\n");
  });
});
