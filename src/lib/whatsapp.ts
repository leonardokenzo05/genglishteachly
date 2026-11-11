import { formatBRL } from "@/lib/format";
import { formatBillingPeriodLabel } from "@/lib/receipt-pdf";

// Abre uma conversa no WhatsApp (app ou Web) via wa.me. O envio continua sendo feito
// pelo professor dentro do WhatsApp; o sistema nunca envia mensagens sozinho.
export function buildWhatsappUrl(phone: string, text?: string) {
  const digits = phone.replace(/\D/g, "");
  // Numeros brasileiros sem codigo do pais tem 10 ou 11 digitos (DDD + numero).
  const number = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function hasWhatsappPhone(phone: string | null | undefined): phone is string {
  return Boolean(phone && phone.replace(/\D/g, "").length >= 10);
}

export function buildPaymentReminderMessage(params: {
  recipientName: string;
  studentName: string;
  isGuardian: boolean;
  billingPeriod: string;
  dueDate: string;
  balance: number;
  pixKey: string | null;
}) {
  const firstName = params.recipientName.trim().split(/\s+/)[0] || params.recipientName;
  const [year, month, day] = params.dueDate.split("-");
  const subject = params.isGuardian ? ` de ${params.studentName.trim()}` : "";

  return [
    `Oi, ${firstName}! Tudo bem?`,
    "",
    `Passando para lembrar da mensalidade${subject} de ${formatBillingPeriodLabel(
      params.billingPeriod,
    )}, no valor de ${formatBRL(params.balance)}, que venceu em ${day}/${month}/${year}.`,
    ...(params.pixKey ? ["", `Pix: ${params.pixKey}`] : []),
    "",
    "Se já pagou, pode desconsiderar. Obrigado!",
  ].join("\n");
}
