import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Copy, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  EmptyState,
  InvoiceStatusBadge,
  PortalError,
  PortalLoading,
  PortalPageHeader,
  formatDueDate,
  getPortalInvoiceDisplayStatus,
  isInvoiceDueByThisMonth,
  isInvoiceOpen,
  usePortalInvoices,
  usePortalPayments,
  usePortalProfile,
} from "@/components/student/portal-shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBRL } from "@/lib/format";
import { formatBillingPeriodLabel } from "@/lib/receipt-pdf";
import {
  downloadPortalReceipt,
  getPortalInvoiceBalance,
  type PortalInvoice,
  type PortalPayment,
} from "@/lib/student-portal";
import { paymentMethodLabels } from "@/lib/students";

export const Route = createFileRoute("/aluno/financeiro")({
  head: () => ({ meta: [{ title: "Financeiro - Area do aluno - GenGlish" }] }),
  component: StudentFinancial,
});

function StudentFinancial() {
  const profileQuery = usePortalProfile();
  const invoicesQuery = usePortalInvoices();
  const paymentsQuery = usePortalPayments();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const invoices = invoicesQuery.data ?? [];
  const openInvoices = invoices
    .filter((invoice) => isInvoiceOpen(invoice) && isInvoiceDueByThisMonth(invoice))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const upcomingInvoices = invoices
    .filter((invoice) => isInvoiceOpen(invoice) && !isInvoiceDueByThisMonth(invoice))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const pixKey = profileQuery.data?.teacher_pix_key;

  async function copyPixKey() {
    if (!pixKey) return;
    try {
      await navigator.clipboard.writeText(pixKey);
      toast.success("Chave Pix copiada.");
    } catch {
      toast.error("Nao foi possivel copiar. Selecione a chave e copie manualmente.");
    }
  }

  async function handleDownload(payment: PortalPayment) {
    if (!profileQuery.data) return;
    setDownloadingId(payment.id);
    try {
      await downloadPortalReceipt(payment, profileQuery.data);
    } catch (error) {
      console.error(error);
      toast.error("Nao foi possivel gerar o recibo.");
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PortalPageHeader title="Financeiro" description="Suas faturas, pagamentos e recibos." />

      {pixKey && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Chave Pix de {profileQuery.data?.teacher_name}
              </p>
              <p className="break-all font-mono text-sm font-medium text-foreground">{pixKey}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => void copyPixKey()}>
              <Copy className="h-4 w-4" />
              Copiar
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Em aberto</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {invoicesQuery.isLoading ? (
            <PortalLoading />
          ) : invoicesQuery.isError ? (
            <PortalError />
          ) : openInvoices.length === 0 ? (
            <EmptyState>Tudo em dia. Nenhuma fatura em aberto.</EmptyState>
          ) : (
            openInvoices.map((invoice) => <InvoiceRow key={invoice.id} invoice={invoice} />)
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recibos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {paymentsQuery.isLoading ? (
            <PortalLoading />
          ) : paymentsQuery.isError ? (
            <PortalError />
          ) : (paymentsQuery.data ?? []).length === 0 ? (
            <EmptyState>Nenhum pagamento registrado ainda.</EmptyState>
          ) : (
            (paymentsQuery.data ?? []).map((payment) => (
              <div
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm"
              >
                <div>
                  <p className="font-medium capitalize">
                    {formatBillingPeriodLabel(payment.billing_period)}
                  </p>
                  <p className="text-muted-foreground">
                    {formatBRL(Number(payment.amount))} ·{" "}
                    {paymentMethodLabels[payment.payment_method]} · pago em{" "}
                    {new Date(payment.payment_date).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleDownload(payment)}
                  disabled={downloadingId === payment.id || !profileQuery.data}
                >
                  {downloadingId === payment.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Recibo
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {upcomingInvoices.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Proximas faturas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcomingInvoices.map((invoice) => (
              <InvoiceRow key={invoice.id} invoice={invoice} />
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function InvoiceRow({ invoice }: { invoice: PortalInvoice }) {
  const balance = getPortalInvoiceBalance(invoice);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm">
      <div>
        <p className="font-medium capitalize">{formatBillingPeriodLabel(invoice.billing_period)}</p>
        <p className="text-muted-foreground">
          Vence em {formatDueDate(invoice.due_date)}
          {invoice.amount_paid > 0 && ` · ja pago ${formatBRL(invoice.amount_paid)}`}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="font-semibold text-foreground">{formatBRL(balance)}</span>
        <InvoiceStatusBadge status={getPortalInvoiceDisplayStatus(invoice)} />
      </div>
    </div>
  );
}
