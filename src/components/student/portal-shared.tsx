import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import {
  getPortalInvoices,
  getPortalLessons,
  getPortalMakeups,
  getPortalMaterials,
  getPortalPayments,
  getPortalProfile,
  type PortalInvoice,
} from "@/lib/student-portal";
import { invoiceStatusLabels, type InvoiceStatus } from "@/lib/students";

// Consultas da area do aluno. Todas comecam com "portal" para o logout limpar
// tudo de uma vez se precisar.
export const usePortalProfile = () =>
  useQuery({ queryKey: ["portal", "profile"], queryFn: getPortalProfile });
export const usePortalLessons = () =>
  useQuery({ queryKey: ["portal", "lessons"], queryFn: getPortalLessons });
export const usePortalMakeups = () =>
  useQuery({ queryKey: ["portal", "makeups"], queryFn: getPortalMakeups });
export const usePortalInvoices = () =>
  useQuery({ queryKey: ["portal", "invoices"], queryFn: getPortalInvoices });
export const usePortalPayments = () =>
  useQuery({ queryKey: ["portal", "payments"], queryFn: getPortalPayments });
export const usePortalMaterials = () =>
  useQuery({ queryKey: ["portal", "materials"], queryFn: getPortalMaterials });

export function PortalPageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

export function PortalLoading() {
  return (
    <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      Carregando...
    </div>
  );
}

export function PortalError({ children }: { children?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      <AlertCircle className="h-4 w-4 shrink-0" />
      {children ?? "Nao foi possivel carregar os dados. Tente recarregar a pagina."}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-muted-foreground">{children}</p>;
}

// Igual a getDisplayInvoiceStatus (src/lib/financial.ts): fatura vencida e nao
// paga aparece como atrasada mesmo antes de o status mudar no banco.
export function getPortalInvoiceDisplayStatus(invoice: PortalInvoice): InvoiceStatus {
  if (
    invoice.status !== "paid" &&
    invoice.status !== "canceled" &&
    new Date(`${invoice.due_date}T23:59:59`) < new Date()
  ) {
    return "overdue";
  }
  return invoice.status;
}

// Faturas recorrentes sao criadas com meses de antecedencia; so as que vencem
// ate o fim do mes atual contam como "em aberto".
export function isInvoiceDueByThisMonth(invoice: PortalInvoice) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return invoice.due_date.slice(0, 7) <= currentMonth;
}

export function isInvoiceOpen(invoice: PortalInvoice) {
  return invoice.status !== "paid" && invoice.status !== "canceled";
}

const invoiceBadgeVariants: Record<
  InvoiceStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  pending: "secondary",
  partial: "secondary",
  overdue: "destructive",
  paid: "default",
  canceled: "outline",
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <Badge variant={invoiceBadgeVariants[status]}>{invoiceStatusLabels[status]}</Badge>;
}

export function formatDueDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

export function formatLongDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date(value));
}
