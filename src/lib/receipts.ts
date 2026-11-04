import { supabase } from "@/lib/supabase";
import { buildReceiptPdf } from "@/lib/receipt-pdf";
import type { PaymentMethod } from "@/lib/students";

export { formatBillingPeriodLabel, formatFullDate } from "@/lib/receipt-pdf";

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
      cpf_cnpj: string | null;
    } | null;
  } | null;
};

export type ReceiptTeacher = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  cpf_cnpj: string | null;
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
        "id, invoice_id, amount, payment_method, payment_date, notes, created_at, invoices(id, billing_period, students(id, name, teacher_id, cpf_cnpj))",
      )
      .order("payment_date", { ascending: false }),
    user
      ? supabase
          .from("teachers")
          .select("id, name, email, phone, cpf_cnpj")
          .eq("id", user.id)
          .maybeSingle()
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
  const student = payment.invoices?.students ?? null;
  const receiptNumber = getReceiptNumber(payment);
  const doc = await buildReceiptPdf({
    receiptNumber,
    issuedAt: new Date(),
    amount: Number(payment.amount),
    paymentMethod: payment.payment_method,
    paymentDate: payment.payment_date,
    billingPeriod: payment.invoices?.billing_period ?? "",
    notes: payment.notes,
    student: student ? { name: student.name, cpfCnpj: student.cpf_cnpj } : null,
    teacher: teacher
      ? {
          name: teacher.name,
          email: teacher.email,
          phone: teacher.phone,
          cpfCnpj: teacher.cpf_cnpj,
        }
      : null,
  });

  doc.save(`${receiptNumber}-${slugify(student?.name ?? "aluno")}.pdf`);
}

export function getReceiptNumber(payment: ReceiptPayment) {
  const billingPeriod = payment.invoices?.billing_period?.replace("-", "") ?? "000000";
  return `REC-${billingPeriod}-${payment.id.slice(0, 8).toUpperCase()}`;
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}
