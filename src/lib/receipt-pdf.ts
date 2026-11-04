import type { jsPDF as JsPDF } from "jspdf";

import { formatBRL } from "@/lib/format";
import type { PaymentMethod } from "@/lib/students";

// Pure PDF builder for payment receipts (no Supabase imports), so it can be
// rendered outside the app for previews.

export type ReceiptPdfData = {
  receiptNumber: string;
  issuedAt: Date;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentDate: string;
  billingPeriod: string;
  notes: string | null;
  student: { name: string; cpfCnpj: string | null } | null;
  teacher: {
    name: string;
    email: string | null;
    phone: string | null;
    cpfCnpj: string | null;
  } | null;
};

const PAGE_WIDTH = 210;
const MARGIN = 20;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const RIGHT = PAGE_WIDTH - MARGIN;

// Same palette as the contract PDF (src/lib/contracts.ts).
const COLOR_NAVY: RGB = [27, 34, 89];
const COLOR_INK: RGB = [33, 37, 41];
const COLOR_MUTED: RGB = [108, 117, 125];
const COLOR_LINE: RGB = [222, 226, 230];
const COLOR_SOFT_BG: RGB = [238, 243, 253];

type RGB = [number, number, number];

export async function buildReceiptPdf(data: ReceiptPdfData): Promise<JsPDF> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  const teacherName = data.teacher?.name?.trim() || "Professor(a)";
  const studentName = data.student?.name?.trim() || "Aluno removido";
  const periodLabel = capitalize(formatBillingPeriodLabel(data.billingPeriod));
  const amountLabel = formatBRL(data.amount);

  doc.setProperties({
    title: `Recibo ${data.receiptNumber}`,
    subject: `Mensalidade ${periodLabel}`,
    author: teacherName,
  });

  const text = (value: string, x: number, y: number, options?: Parameters<JsPDF["text"]>[3]) =>
    doc.text(toPdfText(value), x, y, options);
  const style = (size: number, weight: "normal" | "bold", color: RGB) => {
    doc.setFontSize(size);
    doc.setFont("helvetica", weight);
    doc.setTextColor(...color);
  };

  // Top accent bar
  doc.setFillColor(...COLOR_NAVY);
  doc.rect(0, 0, PAGE_WIDTH, 6, "F");

  // Header: issuer on the left, document title on the right
  style(15, "bold", COLOR_NAVY);
  text(teacherName, MARGIN, 24, { maxWidth: 105 });

  style(9, "normal", COLOR_MUTED);
  const issuerLines = [
    data.teacher?.cpfCnpj ? `${documentLabel(data.teacher.cpfCnpj)}: ${data.teacher.cpfCnpj}` : "",
    [data.teacher?.email, data.teacher?.phone].filter(Boolean).join("  |  "),
  ].filter(Boolean);
  issuerLines.forEach((line, index) => text(line, MARGIN, 31 + index * 5));

  style(22, "bold", COLOR_NAVY);
  text("RECIBO", RIGHT, 24, { align: "right" });
  style(9, "normal", COLOR_MUTED);
  text(`Nº ${data.receiptNumber}`, RIGHT, 31, { align: "right" });
  text(`Emitido em ${formatFullDate(data.issuedAt)}`, RIGHT, 36, { align: "right" });

  doc.setDrawColor(...COLOR_LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, 46, RIGHT, 46);

  // Highlighted amount
  const boxY = 54;
  const boxHeight = 28;
  doc.setFillColor(...COLOR_SOFT_BG);
  doc.roundedRect(MARGIN, boxY, CONTENT_WIDTH, boxHeight, 3, 3, "F");
  doc.setFillColor(...COLOR_NAVY);
  doc.rect(MARGIN, boxY, 2, boxHeight, "F");

  style(8, "bold", COLOR_MUTED);
  text("VALOR RECEBIDO", MARGIN + 9, boxY + 9);
  style(22, "bold", COLOR_NAVY);
  text(amountLabel, MARGIN + 9, boxY + 20);

  style(8, "bold", COLOR_MUTED);
  text("COMPETÊNCIA", RIGHT - 8, boxY + 9, { align: "right" });
  style(13, "bold", COLOR_INK);
  text(periodLabel, RIGHT - 8, boxY + 19, { align: "right" });

  // Declaration
  const studentDoc = data.student?.cpfCnpj
    ? `, ${documentLabel(data.student.cpfCnpj)} ${data.student.cpfCnpj},`
    : "";
  const declaration =
    `Recebi de ${studentName}${studentDoc} a importância de ${amountLabel} ` +
    `(${amountInWords(data.amount)}), referente à mensalidade de ` +
    `${formatBillingPeriodLabel(data.billingPeriod)}.`;

  style(11, "normal", COLOR_INK);
  const declarationLines: string[] = doc.splitTextToSize(toPdfText(declaration), CONTENT_WIDTH);
  let y = boxY + boxHeight + 16;
  doc.setLineHeightFactor(1.5);
  doc.text(declarationLines, MARGIN, y);
  doc.setLineHeightFactor(1.15);
  y += declarationLines.length * 11 * 0.3528 * 1.5 + 10;

  // Details
  style(8, "bold", COLOR_MUTED);
  text("DETALHES DO PAGAMENTO", MARGIN, y);
  y += 4;

  const details: [string, string][] = [
    ["Aluno(a)", studentName],
    ["Recebido por", teacherName],
    ["Forma de pagamento", pdfPaymentMethodLabels[data.paymentMethod] ?? data.paymentMethod],
    ["Data do pagamento", formatFullDate(data.paymentDate)],
  ];
  const columnWidth = CONTENT_WIDTH / 2;
  const rowHeight = 15;

  details.forEach(([label, value], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = MARGIN + column * columnWidth;
    const rowY = y + row * rowHeight;

    if (column === 0) {
      doc.setDrawColor(...COLOR_LINE);
      doc.line(MARGIN, rowY, RIGHT, rowY);
    }
    style(8, "normal", COLOR_MUTED);
    text(label, x, rowY + 5.5);
    style(11, "bold", COLOR_INK);
    text(value, x, rowY + 11, { maxWidth: columnWidth - 6 });
  });
  y += Math.ceil(details.length / 2) * rowHeight;
  doc.setDrawColor(...COLOR_LINE);
  doc.line(MARGIN, y, RIGHT, y);

  const notes = data.notes?.trim();
  if (notes) {
    y += 5.5;
    style(8, "normal", COLOR_MUTED);
    text("Observações", MARGIN, y);
    style(10, "normal", COLOR_INK);
    const noteLines: string[] = doc.splitTextToSize(toPdfText(notes), CONTENT_WIDTH).slice(0, 4);
    doc.text(noteLines, MARGIN, y + 5.5);
    y += 5.5 + noteLines.length * 4.6 + 2;
    doc.line(MARGIN, y, RIGHT, y);
  }

  // Signature
  const signatureY = Math.max(y + 38, 200);
  const center = PAGE_WIDTH / 2;
  doc.setDrawColor(...COLOR_INK);
  doc.setLineWidth(0.3);
  doc.line(center - 45, signatureY, center + 45, signatureY);
  style(11, "bold", COLOR_INK);
  text(teacherName, center, signatureY + 6, { align: "center" });
  style(9, "normal", COLOR_MUTED);
  text(
    data.teacher?.cpfCnpj
      ? `${documentLabel(data.teacher.cpfCnpj)}: ${data.teacher.cpfCnpj}`
      : "Professor(a)",
    center,
    signatureY + 11,
    { align: "center" },
  );

  // Footer
  doc.setDrawColor(...COLOR_LINE);
  doc.line(MARGIN, 280, RIGHT, 280);
  style(8, "normal", COLOR_MUTED);
  text(`Recibo nº ${data.receiptNumber}`, MARGIN, 285);
  text("Gerado pelo GenGlish a partir do pagamento registrado.", RIGHT, 285, {
    align: "right",
  });

  return doc;
}

const pdfPaymentMethodLabels: Record<PaymentMethod, string> = {
  pix: "Pix",
  credit_card: "Cartão de crédito",
  cash: "Dinheiro",
  bank_transfer: "Transferência bancária",
  boleto: "Boleto",
};

export function formatBillingPeriodLabel(period: string) {
  const [year, month] = period.split("-");
  const monthIndex = Number(month) - 1;

  if (!year || Number.isNaN(monthIndex)) return period || "Sem competencia";

  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
    new Date(Number(year), monthIndex, 1),
  );
}

export function formatFullDate(date: Date | string) {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(value);
}

function documentLabel(value: string) {
  return value.replace(/\D/g, "").length > 11 ? "CNPJ" : "CPF";
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// jsPDF's built-in fonts only cover Latin-1 (see toPdfText in contracts.ts).
const PDF_CHAR_REPLACEMENTS: Record<number, string> = {
  0x00a0: " ",
  0x202f: " ",
  0x2013: "-",
  0x2014: "-",
  0x2018: "'",
  0x2019: "'",
  0x201c: '"',
  0x201d: '"',
  0x2022: "-",
  0x2026: "...",
};

function toPdfText(value: string) {
  return Array.from(value, (char) => {
    const code = char.codePointAt(0) ?? 0;
    return PDF_CHAR_REPLACEMENTS[code] ?? (code > 0xff ? "" : char);
  }).join("");
}

// ---------------------------------------------------------------------------
// Amount in words (pt-BR), e.g. 1250.5 -> "mil duzentos e cinquenta reais e
// cinquenta centavos"
// ---------------------------------------------------------------------------

const UNITS = [
  "zero",
  "um",
  "dois",
  "três",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
  "dez",
  "onze",
  "doze",
  "treze",
  "quatorze",
  "quinze",
  "dezesseis",
  "dezessete",
  "dezoito",
  "dezenove",
];
const TENS = [
  "",
  "",
  "vinte",
  "trinta",
  "quarenta",
  "cinquenta",
  "sessenta",
  "setenta",
  "oitenta",
  "noventa",
];
const HUNDREDS = [
  "",
  "cento",
  "duzentos",
  "trezentos",
  "quatrocentos",
  "quinhentos",
  "seiscentos",
  "setecentos",
  "oitocentos",
  "novecentos",
];

function below1000(n: number): string {
  if (n === 100) return "cem";
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds) parts.push(HUNDREDS[hundreds]!);
  if (rest) {
    if (rest < 20) parts.push(UNITS[rest]!);
    else {
      const tens = Math.floor(rest / 10);
      const units = rest % 10;
      parts.push(units ? `${TENS[tens]} e ${UNITS[units]}` : TENS[tens]!);
    }
  }
  return parts.join(" e ");
}

export function integerInWords(n: number): string {
  if (n === 0) return "zero";

  const groups: { value: number; words: string }[] = [];
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const units = n % 1000;

  if (millions) {
    groups.push({
      value: millions * 1_000_000,
      words: `${below1000(millions)} ${millions === 1 ? "milhão" : "milhões"}`,
    });
  }
  if (thousands) {
    groups.push({
      value: thousands * 1000,
      words: thousands === 1 ? "mil" : `${below1000(thousands)} mil`,
    });
  }
  if (units) groups.push({ value: units, words: below1000(units) });

  return groups.reduce((sentence, group, index) => {
    if (index === 0) return group.words;
    // "e" before the last group when it is < 100 or a round hundred.
    const isLast = index === groups.length - 1;
    const useAnd = isLast && (units < 100 || units % 100 === 0) && group.value === units;
    return `${sentence}${useAnd ? " e " : " "}${group.words}`;
  }, "");
}

export function amountInWords(value: number): string {
  const totalCents = Math.round(Math.abs(value) * 100);
  const reais = Math.floor(totalCents / 100);
  const cents = totalCents % 100;
  const parts: string[] = [];

  if (reais > 0) {
    const roundMillions = reais >= 1_000_000 && reais % 1_000_000 === 0;
    parts.push(
      `${integerInWords(reais)}${roundMillions ? " de" : ""} ${reais === 1 ? "real" : "reais"}`,
    );
  }
  if (cents > 0) parts.push(`${integerInWords(cents)} ${cents === 1 ? "centavo" : "centavos"}`);

  return parts.length ? parts.join(" e ") : "zero real";
}
