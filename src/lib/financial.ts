import { supabase } from "@/lib/supabase";
import { getProfilePhotoDisplayUrl } from "@/lib/profile-photos";
import type { Invoice, Level, Payment, PaymentMethod } from "@/lib/students";

export type FinancialFilter = "open" | "paid" | "all";

export type FinancialInvoice = Invoice & {
  students: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    guardian_name?: string | null;
    guardian_phone?: string | null;
    photo_url: string | null;
    photo_display_url: string | null;
    level: Level;
  } | null;
  payments: Payment[];
};

export type FinancialRevenuePoint = {
  month: string;
  receita: number;
  previsto: number;
};

export type FinancialData = {
  invoices: FinancialInvoice[];
  students: FinancialStudent[];
  revenue: FinancialRevenuePoint[];
  stats: {
    monthRevenue: number;
    forecastRevenue: number;
    openBalance: number;
    paidInvoices: number;
  };
};

export type FinancialStudent = {
  id: string;
  name: string;
  lesson_price: number;
  weekly_frequency: number;
  due_day: number;
  payment_method: PaymentMethod;
  active: boolean;
};

export type InvoiceInput = {
  student_id: string;
  billing_period: string;
  amount_original: number;
  due_date: string;
  payment_method: PaymentMethod | null;
  notes: string | null;
};

export async function getFinancialData() {
  const [invoices, students] = await Promise.all([
    listFinancialInvoices(),
    listFinancialStudents(),
  ]);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const allPayments = invoices.flatMap((invoice) => invoice.payments ?? []);
  const activeStudents = students.filter((student) => student.active);
  const monthRevenue = allPayments
    .filter((payment) => new Date(payment.payment_date) >= monthStart)
    .reduce((sum, payment) => sum + Number(payment.amount), 0);
  const forecastRevenue = activeStudents.reduce(
    (sum, student) => sum + Number(student.lesson_price) * student.weekly_frequency * 4,
    0,
  );
  const openBalance = invoices
    .filter((invoice) => getDisplayInvoiceStatus(invoice) !== "paid")
    .reduce((sum, invoice) => sum + getInvoiceBalance(invoice), 0);

  return {
    invoices,
    students,
    revenue: buildFinancialRevenue(invoices, forecastRevenue, now),
    stats: {
      monthRevenue,
      forecastRevenue,
      openBalance,
      paidInvoices: invoices.filter((invoice) => invoice.status === "paid").length,
    },
  } satisfies FinancialData;
}

export async function createInvoice(input: InvoiceInput) {
  const { data, error } = await supabase.from("invoices").insert(input).select("id").single();

  if (error) throw error;

  return data.id as string;
}

export async function deleteInvoice(invoiceId: string) {
  const { error } = await supabase.from("invoices").delete().eq("id", invoiceId);

  if (error) throw error;
}

export function filterFinancialInvoices(invoices: FinancialInvoice[], filter: FinancialFilter) {
  if (filter === "all") return invoices;

  return invoices.filter((invoice) => {
    const status = getDisplayInvoiceStatus(invoice);
    return filter === "paid" ? status === "paid" : status !== "paid";
  });
}

export function getInvoiceNetAmount(invoice: Invoice) {
  return (
    Number(invoice.amount_original) -
    Number(invoice.discount) +
    Number(invoice.interest) +
    Number(invoice.fine)
  );
}

export function getInvoiceBalance(invoice: Invoice) {
  return Math.max(getInvoiceNetAmount(invoice) - Number(invoice.amount_paid), 0);
}

export function getDisplayInvoiceStatus(invoice: Invoice) {
  if (
    invoice.status !== "paid" &&
    invoice.status !== "canceled" &&
    new Date(`${invoice.due_date}T23:59:59`) < new Date()
  ) {
    return "overdue";
  }

  return invoice.status;
}

export function getTodayInputDate() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate(),
  ).padStart(2, "0")}`;
}

async function listFinancialInvoices() {
  // students(*) traz telefone e responsavel para a cobranca por WhatsApp. As colunas
  // guardian_* vem de contracts_migration.sql; com "*" a tela funciona mesmo sem ela.
  const { data, error } = await supabase
    .from("invoices")
    .select(
      "*, students(*), payments(id, invoice_id, amount, payment_method, payment_date, receipt_file_path, notes, created_at)",
    )
    .order("due_date", { ascending: false });

  if (error) throw error;

  return Promise.all(
    ((data ?? []) as FinancialInvoice[]).map(async (invoice) => ({
      ...invoice,
      students: invoice.students
        ? {
            ...invoice.students,
            photo_display_url: await getProfilePhotoDisplayUrl(invoice.students.photo_url),
          }
        : null,
    })),
  );
}

async function listFinancialStudents() {
  const { data, error } = await supabase
    .from("students")
    .select("id, name, lesson_price, weekly_frequency, due_day, payment_method, active")
    .order("name", { ascending: true });

  if (error) throw error;

  return (data ?? []) as FinancialStudent[];
}

function buildFinancialRevenue(invoices: FinancialInvoice[], forecastRevenue: number, now: Date) {
  const allPayments = invoices.flatMap((invoice) => invoice.payments ?? []);

  return Array.from({ length: 6 }, (_item, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const receita = allPayments
      .filter((payment) => isSamePaymentMonth(payment.payment_date, date))
      .reduce((sum, payment) => sum + Number(payment.amount), 0);

    return {
      month: date.toLocaleDateString("pt-BR", { month: "short" }),
      receita,
      previsto: forecastRevenue,
    };
  });
}

function isSamePaymentMonth(paymentDate: string, monthDate: Date) {
  const date = new Date(paymentDate);
  return date.getMonth() === monthDate.getMonth() && date.getFullYear() === monthDate.getFullYear();
}

export function paymentMethodLabel(method: PaymentMethod) {
  const labels: Record<PaymentMethod, string> = {
    pix: "Pix",
    credit_card: "Cartao",
    cash: "Dinheiro",
    bank_transfer: "Transferencia",
    boleto: "Boleto",
  };

  return labels[method];
}
