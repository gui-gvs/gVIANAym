import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { StudentReportData } from "@/modules/reports/service";

/**
 * Relatório PDF do aluno (REQUISITOS §17). Layout simples para leitura e
 * impressão, em A4, com as cores da marca (RED CORE: #D71920 e #151515).
 * Usa somente a fonte padrão Helvetica (codificação WinAnsi), que cobre o português.
 */

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 48;
const RED = rgb(0xd7 / 255, 0x19 / 255, 0x20 / 255);
const INK = rgb(0x15 / 255, 0x15 / 255, 0x15 / 255);
const MUTED = rgb(0.45, 0.45, 0.45);

const statusLabel: Record<string, string> = {
  awaiting_start_choice: "Aguardando escolha de início",
  scheduled: "Programado",
  pending: "Pendente",
  in_progress: "Em andamento",
  completed: "Realizado",
  not_done: "Não realizado",
};

/** Remove caracteres fora de WinAnsi, para a fonte padrão não falhar. */
function safe(text: string): string {
  return text.replace(
    /[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2026]/g,
    "?",
  );
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of safe(text).split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) {
        line = candidate;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

class Writer {
  private page: PDFPage;
  private y: number;

  constructor(
    private readonly doc: PDFDocument,
    private readonly regular: PDFFont,
    private readonly bold: PDFFont,
  ) {
    this.page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  private ensure(height: number): void {
    if (this.y - height < MARGIN) {
      this.page = this.doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      this.y = PAGE_HEIGHT - MARGIN;
    }
  }

  get width(): number {
    return PAGE_WIDTH - MARGIN * 2;
  }

  heading(text: string): void {
    this.ensure(40);
    this.y -= 18;
    this.page.drawText(safe(text), { x: MARGIN, y: this.y, size: 13, font: this.bold, color: RED });
    this.y -= 8;
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: PAGE_WIDTH - MARGIN, y: this.y },
      thickness: 0.6,
      color: RED,
    });
    this.y -= 14;
  }

  paragraph(text: string, options: { muted?: boolean; bold?: boolean } = {}): void {
    const font = options.bold ? this.bold : this.regular;
    const size = 10;
    for (const line of wrap(text, font, size, this.width)) {
      this.ensure(14);
      this.page.drawText(line, {
        x: MARGIN,
        y: this.y - size,
        size,
        font,
        color: options.muted ? MUTED : INK,
      });
      this.y -= 14;
    }
  }

  /** Tabela simples com larguras relativas. */
  table(headers: string[], rows: string[][], weights: number[]): void {
    const total = weights.reduce((a, b) => a + b, 0);
    const widths = weights.map((w) => (w / total) * this.width);
    const size = 9;
    const drawRow = (cells: string[], font: PDFFont, color = INK) => {
      const wrapped = cells.map((cell, i) => wrap(cell, font, size, (widths[i] ?? 0) - 6));
      const lines = Math.max(1, ...wrapped.map((w) => w.length));
      this.ensure(lines * 12 + 6);
      let x = MARGIN;
      wrapped.forEach((lineSet, i) => {
        lineSet.forEach((line, n) => {
          this.page.drawText(line, { x: x + 3, y: this.y - size - n * 12, size, font, color });
        });
        x += widths[i] ?? 0;
      });
      this.y -= lines * 12 + 4;
      this.page.drawLine({
        start: { x: MARGIN, y: this.y + 2 },
        end: { x: PAGE_WIDTH - MARGIN, y: this.y + 2 },
        thickness: 0.3,
        color: MUTED,
      });
    };
    drawRow(headers, this.bold, RED);
    if (rows.length === 0) {
      this.paragraph("Nenhum registro.", { muted: true });
      return;
    }
    for (const row of rows) drawRow(row, this.regular);
  }

  gap(height = 8): void {
    this.y -= height;
  }
}

function fmt(value: number | null): string {
  return value === null ? "—" : value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

function date(value: string | null): string {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** Gera o PDF do relatório do aluno. Retorna os bytes prontos para download. */
export async function renderStudentReport(data: StudentReportData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle("Relatório do aluno — gVIANAym");
  doc.setProducer("gVIANAym");
  doc.setCreator("gVIANAym");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new Writer(doc, regular, bold);

  w.paragraph("gVIANAym — Relatório de acompanhamento", { bold: true });
  w.paragraph(`Gerado em ${date(data.generatedOn)}.`, { muted: true });

  w.heading("Identificação");
  w.paragraph(
    `Aluno: ${data.studentName ?? "—"}${data.studentUsername ? ` (@${data.studentUsername})` : ""}`,
  );
  if (data.trainerName) w.paragraph(`Personal: ${data.trainerName}`);

  w.heading("Frequência");
  const f = data.frequency;
  w.paragraph(
    `Treinos atribuídos: ${f.total}. Realizados: ${f.completed}. Não realizados: ${f.notDone}. Pendentes: ${f.pending}. ` +
      (f.rate === null
        ? "Ainda não há treinos encerrados."
        : `Percentual de realização: ${f.rate}%.`),
  );

  w.heading("Histórico de treinos");
  w.table(
    ["Treino", "Período", "Status", "Concluído em"],
    data.workouts.map((t) => [
      t.workoutName,
      `${date(t.periodStart)} a ${date(t.periodEnd)}`,
      statusLabel[t.displayStatus] ?? t.displayStatus,
      t.execution?.finishedAt ? date(t.execution.finishedAt) : "—",
    ]),
    [3, 3, 2.5, 2],
  );

  w.heading("Evolução e medidas");
  w.table(
    ["Data", "Peso (kg)", "Cintura (cm)", "Quadril (cm)", "Braço (cm)", "Coxa (cm)"],
    data.measurements.map((m) => [
      date(m.recordedOn),
      fmt(m.weightKg),
      fmt(m.waistCm),
      fmt(m.hipCm),
      fmt(m.armCm),
      fmt(m.thighCm),
    ]),
    [2, 1.5, 1.5, 1.5, 1.5, 1.5],
  );

  w.heading("Metas");
  w.table(
    ["Meta", "Prazo", "Progresso", "Status"],
    data.goals.map((g) => [
      g.name,
      date(g.dueDate),
      `${g.progress}%`,
      g.status === "achieved"
        ? "Concluída"
        : g.status === "cancelled"
          ? "Cancelada"
          : "Em andamento",
    ]),
    [4, 2, 1.5, 2],
  );

  w.heading("Observações e avisos");
  if (data.notes.length === 0) {
    w.paragraph("Nenhuma observação registrada.", { muted: true });
  } else {
    for (const note of data.notes) {
      w.paragraph(
        `${date(note.createdAt)} · ${note.kind === "notice" ? "Aviso" : "Observação"} · ${note.visibility === "private" ? "Privada" : "Visível ao aluno"}`,
        { bold: true },
      );
      w.paragraph(note.body);
      w.gap(4);
    }
  }

  return doc.save();
}
