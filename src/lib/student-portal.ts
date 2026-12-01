import type { User } from "@supabase/supabase-js";

import { buildReceiptPdf } from "@/lib/receipt-pdf";
import { supabase } from "@/lib/supabase";
import type {
  InvoiceStatus,
  LessonStatus,
  MakeupStatus,
  MaterialType,
  PaymentMethod,
} from "@/lib/students";

// Area do aluno. O aluno nunca le as tabelas do professor diretamente: tudo passa
// pelas funcoes student_portal_* do banco (database/student_portal_migration.sql),
// que devolvem so colunas seguras do aluno logado.

export type AppRole = "teacher" | "student" | "none";

// Guardado no user_metadata no cadastro feito pela pagina de convite. Serve so
// para saber qual convite aceitar depois da confirmacao do email; quem decide se
// a conta e de aluno e o vinculo students.auth_user_id no banco.
export const inviteTokenMetadataKey = "student_invite_token";

export function getPendingInviteToken(user: User) {
  const value = user.user_metadata?.[inviteTokenMetadataKey];
  return typeof value === "string" && value ? value : null;
}

export async function getMyRole(): Promise<AppRole> {
  const { data, error } = await supabase.rpc("get_my_role");
  if (error) throw error;
  return data === "teacher" || data === "student" ? data : "none";
}

export async function acceptStudentInvite(token: string) {
  const { data, error } = await supabase.rpc("accept_student_invite", { p_token: token });
  if (error) throw error;
  return data as string;
}

export type InviteInfo = {
  status: "valid" | "expired" | "accepted" | "revoked";
  teacher_name: string;
  student_first_name: string;
};

export async function getStudentInviteInfo(token: string) {
  if (!isUuid(token)) return null;
  const { data, error } = await supabase.rpc("get_student_invite_info", { p_token: token });
  if (error) throw error;
  return ((data as InviteInfo[] | null) ?? [])[0] ?? null;
}

// ---------------------------------------------------------------------------
// Lado do professor: convites
// ---------------------------------------------------------------------------

export type StudentInvite = {
  id: string;
  student_id: string;
  token: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

export async function getLatestStudentInvite(studentId: string) {
  const { data, error } = await supabase
    .from("student_invites")
    .select("id, student_id, token, expires_at, accepted_at, revoked_at, created_at")
    .eq("student_id", studentId)
    .is("revoked_at", null)
    .is("accepted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data as StudentInvite | null;
}

export async function createStudentInvite(studentId: string) {
  const { data, error } = await supabase.rpc("create_student_invite", {
    p_student_id: studentId,
  });
  if (error) throw error;
  return data as StudentInvite;
}

export async function revokeStudentInvite(inviteId: string) {
  const { error } = await supabase
    .from("student_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId);
  if (error) throw error;
}

export async function revokeStudentPortalAccess(studentId: string) {
  const { error } = await supabase
    .from("students")
    .update({ auth_user_id: null })
    .eq("id", studentId);
  if (error) throw error;
}

export function buildInviteUrl(token: string) {
  return `${window.location.origin}/convite/${token}`;
}

export function buildInviteMessage(params: {
  studentName: string;
  teacherName: string | null;
  url: string;
}) {
  const firstName = params.studentName.trim().split(/\s+/)[0] || params.studentName;
  return [
    `Oi, ${firstName}! Tudo bem?`,
    "",
    `${params.teacherName ? `Aqui e ${params.teacherName}. ` : ""}Criei seu acesso a area do aluno do GenGlish, onde voce acompanha suas aulas, faturas, recibos e materiais.`,
    "",
    `Para ativar, crie sua conta por este link (vale por 7 dias):`,
    params.url,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Lado do aluno: dados do portal
// ---------------------------------------------------------------------------

export type PortalProfile = {
  student_id: string;
  student_name: string;
  student_cpf_cnpj: string | null;
  student_active: boolean;
  teacher_name: string;
  teacher_email: string | null;
  teacher_phone: string | null;
  teacher_cpf_cnpj: string | null;
  teacher_pix_key: string | null;
};

export type PortalLesson = {
  id: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: LessonStatus;
  meet_link: string | null;
};

export type PortalMakeup = {
  id: string;
  original_date: string;
  scheduled_date: string | null;
  status: MakeupStatus;
};

export type PortalInvoice = {
  id: string;
  billing_period: string;
  amount_original: number;
  amount_paid: number;
  discount: number;
  interest: number;
  fine: number;
  status: InvoiceStatus;
  due_date: string;
  payment_date: string | null;
};

export type PortalPayment = {
  id: string;
  invoice_id: string;
  billing_period: string;
  amount: number;
  payment_method: PaymentMethod;
  payment_date: string;
};

export type PortalMaterial = {
  id: string;
  title: string;
  description: string | null;
  type: MaterialType;
  file_path: string | null;
  external_url: string | null;
  size_bytes: number | null;
  shared_at: string;
};

async function callPortal<T>(fn: string) {
  const { data, error } = await supabase.rpc(fn);
  if (error) throw error;
  return (data ?? []) as T[];
}

export async function getPortalProfile() {
  const rows = await callPortal<PortalProfile>("student_portal_profile");
  return rows[0] ?? null;
}

export const getPortalLessons = () => callPortal<PortalLesson>("student_portal_lessons");
export const getPortalMakeups = () => callPortal<PortalMakeup>("student_portal_makeups");
export const getPortalPayments = () => callPortal<PortalPayment>("student_portal_payments");
export const getPortalMaterials = () => callPortal<PortalMaterial>("student_portal_materials");

export async function getPortalInvoices() {
  const rows = await callPortal<PortalInvoice>("student_portal_invoices");
  return rows.map((invoice) => ({
    ...invoice,
    amount_original: Number(invoice.amount_original),
    amount_paid: Number(invoice.amount_paid),
    discount: Number(invoice.discount),
    interest: Number(invoice.interest),
    fine: Number(invoice.fine),
  }));
}

export function getPortalInvoiceBalance(invoice: PortalInvoice) {
  const net = invoice.amount_original - invoice.discount + invoice.interest + invoice.fine;
  return Math.max(net - invoice.amount_paid, 0);
}

export async function openPortalMaterial(material: PortalMaterial) {
  if (material.external_url) {
    window.open(material.external_url, "_blank", "noopener,noreferrer");
    return;
  }
  if (!material.file_path) return;

  // Abre a aba antes do await para o navegador nao bloquear como popup.
  const tab = window.open("", "_blank");
  const { data, error } = await supabase.storage
    .from("materials")
    .createSignedUrl(material.file_path, 60);

  if (error || !data?.signedUrl) {
    tab?.close();
    throw error ?? new Error("Nao foi possivel abrir o arquivo.");
  }

  if (tab) {
    tab.opener = null;
    tab.location.href = data.signedUrl;
  } else {
    window.location.href = data.signedUrl;
  }
}

export function getPortalReceiptNumber(payment: PortalPayment) {
  // Mesmo formato de getReceiptNumber (src/lib/receipts.ts), para o recibo do
  // aluno ter o mesmo numero do recibo gerado pelo professor.
  const billingPeriod = payment.billing_period?.replace("-", "") ?? "000000";
  return `REC-${billingPeriod}-${payment.id.slice(0, 8).toUpperCase()}`;
}

export async function downloadPortalReceipt(payment: PortalPayment, profile: PortalProfile) {
  const receiptNumber = getPortalReceiptNumber(payment);
  const doc = await buildReceiptPdf({
    receiptNumber,
    issuedAt: new Date(),
    amount: Number(payment.amount),
    paymentMethod: payment.payment_method,
    paymentDate: payment.payment_date,
    billingPeriod: payment.billing_period,
    notes: null,
    student: { name: profile.student_name, cpfCnpj: profile.student_cpf_cnpj },
    teacher: {
      name: profile.teacher_name,
      email: profile.teacher_email,
      phone: profile.teacher_phone,
      cpfCnpj: profile.teacher_cpf_cnpj,
    },
  });

  doc.save(`${receiptNumber}.pdf`);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
