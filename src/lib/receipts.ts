import { supabase } from "@/lib/supabase";
import type { PaymentMethod } from "@/lib/students";

export type ReceiptPayment = {
  id: string;
  invoice_id: string;
  amount: number;
  payment_method: PaymentMethod;
  payment_date: string;
  notes: string | null;
  created_at: string;
  invoices: {
    id: string;
    billing_period: string;
    students: {
      id: string;
      name: string;
      teacher_id: string;
    } | null;
  } | null;
};

export type ReceiptTeacher = {
  id: string;
  name: string;
  email: string;
};

export type ReceiptsData = {
  payments: ReceiptPayment[];
  teacher: ReceiptTeacher | null;
};

export async function getReceiptsData() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;

  const [paymentsResult, teacherResult] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "id, invoice_id, amount, payment_method, payment_date, notes, created_at, invoices(id, billing_period, students(id, name, teacher_id))",
      )
      .order("payment_date", { ascending: false }),
    user
      ? supabase.from("teachers").select("id, name, email").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (paymentsResult.error) throw paymentsResult.error;
  if (teacherResult.error) throw teacherResult.error;

  return {
    payments: (paymentsResult.data ?? []) as ReceiptPayment[],
    teacher: teacherResult.data as ReceiptTeacher | null,
  } satisfies ReceiptsData;
}

export async function generateReceiptPdf(payment: ReceiptPayment, teacher: ReceiptTeacher | null) {
  const { jsPDF } = await import("jspdf");
  const student = payment.invoices?.students;
  const billingPeriod = payment.invoices?.billing_period ?? "";
  const teacherName = teacher?.name || "Professor";
  const receiptNumber = getReceiptNumber(payment);
  const description = `Mensalidade ${formatBillingPeriodLabel(billingPeriod)}`;
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  doc.setProperties({
    title: `Recibo ${receiptNumber}`,
    subject: description,
    author: teacherName,
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("RECIBO DE PAGAMENTO", 105, 28, { align: "center" });

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(`Numero: ${receiptNumber}`, 20, 42);
  doc.text(`Emissao: ${formatFullDate(new Date())}`, 20, 49);

  doc.setDrawColor(210, 214, 220);
  doc.line(20, 58, 190, 58);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Dados do pagamento", 20, 72);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  const rows = [
    ["Aluno", student?.name ?? "Aluno removido"],
    ["Competencia", formatBillingPeriodLabel(billingPeriod)],
    ["Valor", formatBRL(Number(payment.amount))],
    ["Professor", teacherName],
    ["Forma de pagamento", paymentMethodLabels[payment.payment_method]],
    ["Data do pagamento", formatFullDate(payment.payment_date)],
  ];

  rows.forEach(([label, value], index) => {
    const y = 86 + index * 9;
    doc.setFont("helvetica", "bold");
    doc.text(`${label}:`, 20, y);
    doc.setFont("helvetica", "normal");
    doc.text(value, 68, y);
  });

  doc.setDrawColor(235, 237, 240);
  doc.roundedRect(20, 150, 170, 34, 2, 2);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text(
    `Recebi de ${student?.name ?? "Aluno removido"} o valor de ${formatBRL(
      Number(payment.amount),
    )}, referente a ${description}.`,
    28,
    164,
    { maxWidth: 154 },
  );

  doc.line(60, 226, 150, 226);
  doc.text(teacherName, 105, 234, { align: "center" });

  doc.setFontSize(9);
  doc.setTextColor(110, 118, 129);
  doc.text("Documento gerado pelo GenGlish a partir do pagamento registrado.", 105, 282, {
    align: "center",
  });

  doc.save(`${receiptNumber}-${slugify(student?.name ?? "aluno")}.pdf`);
}

export function getReceiptNumber(payment: ReceiptPayment) {
  const billingPeriod = payment.invoices?.billing_period?.replace("-", "") ?? "000000";
  return `REC-${billingPeriod}-${payment.id.slice(0, 8).toUpperCase()}`;
}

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

const paymentMethodLabels: Record<PaymentMethod, string> = {
  pix: "Pix",
  credit_card: "Cartao de credito",
  cash: "Dinheiro",
  bank_transfer: "Transferencia bancaria",
  boleto: "Boleto",
};

function formatBRL(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}
