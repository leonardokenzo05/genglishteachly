import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Download, Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBRL } from "@/lib/format";
import {
  formatBillingPeriodLabel,
  formatFullDate,
  generateReceiptPdf,
  getReceiptNumber,
  getReceiptsData,
  type ReceiptPayment,
  type ReceiptTeacher,
} from "@/lib/receipts";
import { paymentMethodLabels } from "@/lib/students";

const EMPTY_PAYMENTS: ReceiptPayment[] = [];

export const Route = createFileRoute("/receipts")({
  head: () => ({ meta: [{ title: "Recibos - GenGlish" }] }),
  component: Receipts,
});

function Receipts() {
  const [studentFilter, setStudentFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [generatingPaymentId, setGeneratingPaymentId] = useState<string | null>(null);

  const receiptsQuery = useQuery({
    queryKey: ["receipts"],
    queryFn: getReceiptsData,
  });

  const payments = receiptsQuery.data?.payments ?? EMPTY_PAYMENTS;
  const teacher = receiptsQuery.data?.teacher ?? null;
  const filteredPayments = useMemo(
    () => filterPayments(payments, studentFilter, monthFilter),
    [payments, studentFilter, monthFilter],
  );

  async function handleGenerate(payment: ReceiptPayment) {
    try {
      setGeneratingPaymentId(payment.id);
      await generateReceiptPdf(payment, teacher);
      toast.success("Recibo gerado.");
    } catch (error) {
      console.error(error);
      toast.error("Nao foi possivel gerar o recibo.");
    } finally {
      setGeneratingPaymentId(null);
    }
  }

  if (receiptsQuery.isLoading) {
    return (
      <div className="grid min-h-[320px] place-items-center p-6 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando recibos...
        </span>
      </div>
    );
  }

  if (receiptsQuery.isError) {
    return (
      <div className="space-y-6 p-6">
        <PageHeader title="Recibos" description="Nao foi possivel carregar os pagamentos." />
        <Card>
          <CardContent className="py-8 text-sm text-destructive">
            Verifique a conexao com o Supabase e as permissoes RLS.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Recibos"
        description="Gere PDFs sob demanda a partir dos pagamentos ja registrados."
      />

      <Card className="overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h3 className="font-medium">Historico de pagamentos</h3>
            <p className="text-sm text-muted-foreground">
              {filteredPayments.length} de {payments.length} pagamentos
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(220px,320px)_180px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={studentFilter}
                onChange={(event) => setStudentFilter(event.target.value)}
                placeholder="Filtrar por aluno"
                className="pl-9"
              />
            </div>
            <Input
              type="month"
              value={monthFilter}
              onChange={(event) => setMonthFilter(event.target.value)}
              aria-label="Filtrar por mes"
            />
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Numero</TableHead>
              <TableHead>Aluno</TableHead>
              <TableHead>Competencia</TableHead>
              <TableHead>Pagamento</TableHead>
              <TableHead>Forma</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="text-right">Acoes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredPayments.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                  Nenhum pagamento encontrado.
                </TableCell>
              </TableRow>
            )}
            {filteredPayments.map((payment) => (
              <ReceiptRow
                key={payment.id}
                payment={payment}
                teacher={teacher}
                generating={generatingPaymentId === payment.id}
                onGenerate={handleGenerate}
              />
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function ReceiptRow({
  payment,
  teacher,
  generating,
  onGenerate,
}: {
  payment: ReceiptPayment;
  teacher: ReceiptTeacher | null;
  generating: boolean;
  onGenerate: (payment: ReceiptPayment) => void;
}) {
  const student = payment.invoices?.students;

  return (
    <TableRow>
      <TableCell className="font-mono text-xs">{getReceiptNumber(payment)}</TableCell>
      <TableCell>
        {student ? (
          <Link to="/students/$id" params={{ id: student.id }} className="font-medium">
            {student.name}
          </Link>
        ) : (
          <span className="text-sm text-muted-foreground">Aluno removido</span>
        )}
      </TableCell>
      <TableCell className="text-sm">
        {formatBillingPeriodLabel(payment.invoices?.billing_period ?? "")}
      </TableCell>
      <TableCell className="text-sm">{formatFullDate(payment.payment_date)}</TableCell>
      <TableCell className="text-sm">{paymentMethodLabels[payment.payment_method]}</TableCell>
      <TableCell className="text-right font-semibold">
        {formatBRL(Number(payment.amount))}
      </TableCell>
      <TableCell className="text-right">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onGenerate(payment)}
          disabled={!teacher || generating}
          title={teacher ? "Gerar PDF" : "Perfil do professor indisponivel"}
        >
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span className="sr-only">Gerar PDF</span>
        </Button>
      </TableCell>
    </TableRow>
  );
}

function filterPayments(payments: ReceiptPayment[], studentFilter: string, monthFilter: string) {
  const normalizedStudentFilter = normalizeSearch(studentFilter);

  return payments.filter((payment) => {
    const studentName = payment.invoices?.students?.name ?? "";
    const billingPeriod = payment.invoices?.billing_period ?? "";
    const matchesStudent =
      normalizedStudentFilter.length === 0 ||
      normalizeSearch(studentName).includes(normalizedStudentFilter);
    const matchesMonth = monthFilter.length === 0 || billingPeriod === monthFilter;

    return matchesStudent && matchesMonth;
  });
}

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
