import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  DollarSign,
  Loader2,
  Plus,
  Receipt,
  Search,
  Trash2,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/PageHeader";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  createInvoice,
  deleteInvoice,
  filterFinancialInvoices,
  getDisplayInvoiceStatus,
  getFinancialData,
  getInvoiceBalance,
  getInvoiceNetAmount,
  getTodayInputDate,
  paymentMethodLabel,
  type FinancialFilter,
  type FinancialInvoice,
  type FinancialStudent,
  type InvoiceInput,
} from "@/lib/financial";
import { formatBRL, formatDate, initials } from "@/lib/format";
import {
  createInvoicePayment,
  invoiceStatusLabels,
  paymentMethodOptions,
  type InvoiceStatus,
  type PaymentInput,
  type PaymentMethod,
} from "@/lib/students";
import { formatBillingPeriodLabel } from "@/lib/receipts";

const EMPTY_INVOICES: FinancialInvoice[] = [];
const EMPTY_STUDENTS: FinancialStudent[] = [];

export const Route = createFileRoute("/financial")({
  head: () => ({ meta: [{ title: "Financeiro - GenGlish" }] }),
  component: Financial,
});

function Financial() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FinancialFilter>("open");
  const [studentFilter, setStudentFilter] = useState("");
  // "all", "until_current_month" or a "YYYY-MM" month. The default hides future
  // recurring invoices, which otherwise flood the table.
  const [dueFilter, setDueFilter] = useState("until_current_month");
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<string | null>(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");

  const financialQuery = useQuery({
    queryKey: ["financial"],
    queryFn: getFinancialData,
  });

  const paymentMutation = useMutation({
    mutationFn: createInvoicePayment,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["financial"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      setPaymentInvoiceId(null);
      toast.success("Pagamento registrado.");
    },
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel registrar o pagamento.";
      toast.error(message);
    },
  });

  const invoiceMutation = useMutation({
    mutationFn: createInvoice,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["financial"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["student-profile", variables.student_id] }),
      ]);
      setInvoiceOpen(false);
      setSelectedStudentId("");
      toast.success("Fatura cadastrada.");
    },
    onError: (error) => {
      toast.error(getMutationErrorMessage(error, "Nao foi possivel cadastrar a fatura."));
    },
  });

  const deleteInvoiceMutation = useMutation({
    mutationFn: (invoice: FinancialInvoice) => deleteInvoice(invoice.id),
    onSuccess: async (_data, invoice) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["financial"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["student-profile", invoice.student_id] }),
      ]);
      toast.success("Fatura excluida.");
    },
    onError: (error) => {
      toast.error(getMutationErrorMessage(error, "Nao foi possivel excluir a fatura."));
    },
  });

  const invoices = financialQuery.data?.invoices ?? EMPTY_INVOICES;
  const students = financialQuery.data?.students ?? EMPTY_STUDENTS;
  const selectedStudent = students.find((student) => student.id === selectedStudentId) ?? null;
  const dueMonthOptions = useMemo(
    () => Array.from(new Set(invoices.map((invoice) => invoice.due_date.slice(0, 7)))).sort(),
    [invoices],
  );
  const filteredInvoices = useMemo(() => {
    const normalizedStudentFilter = normalizeSearch(studentFilter);
    const currentMonth = getTodayInputDate().slice(0, 7);

    return filterFinancialInvoices(invoices, filter).filter((invoice) => {
      const dueMonth = invoice.due_date.slice(0, 7);
      const matchesDue =
        dueFilter === "all" ||
        (dueFilter === "until_current_month" ? dueMonth <= currentMonth : dueMonth === dueFilter);

      return (
        matchesDue &&
        (normalizedStudentFilter.length === 0 ||
          normalizeSearch(invoice.students?.name ?? "").includes(normalizedStudentFilter))
      );
    });
  }, [dueFilter, filter, invoices, studentFilter]);

  function handleCreatePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const paymentDate = getRequiredString(form, "payment_date");
    const input: PaymentInput = {
      invoice_id: getRequiredString(form, "invoice_id"),
      amount: Number(form.get("amount")),
      payment_method: getRequiredString(form, "payment_method") as PaymentMethod,
      payment_date: new Date(`${paymentDate}T12:00:00`).toISOString(),
      notes: getOptionalString(form, "notes"),
    };

    paymentMutation.mutate(input);
  }

  function handleCreateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const input: InvoiceInput = {
      student_id: getRequiredString(form, "student_id"),
      billing_period: getRequiredString(form, "billing_period"),
      amount_original: Number(form.get("amount_original")),
      due_date: getRequiredString(form, "due_date"),
      payment_method: getOptionalString(form, "payment_method") as PaymentMethod | null,
      notes: getOptionalString(form, "notes"),
    };

    invoiceMutation.mutate(input);
  }

  if (financialQuery.isLoading) {
    return (
      <div className="grid min-h-[320px] place-items-center p-6 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando financeiro...
        </span>
      </div>
    );
  }

  if (financialQuery.isError) {
    return (
      <div className="space-y-6 p-6">
        <PageHeader
          title="Financeiro"
          description="Nao foi possivel carregar os dados financeiros."
        />
        <Card>
          <CardContent className="py-8 text-sm text-destructive">
            Verifique a conexao com o Supabase e as permissoes RLS.
          </CardContent>
        </Card>
      </div>
    );
  }

  const data = financialQuery.data!;
  const cards = [
    { label: "Receita do mes", value: formatBRL(data.stats.monthRevenue), icon: DollarSign },
    { label: "Receita prevista", value: formatBRL(data.stats.forecastRevenue), icon: TrendingUp },
    { label: "Saldo em aberto", value: formatBRL(data.stats.openBalance), icon: AlertCircle },
    { label: "Faturas pagas", value: data.stats.paidInvoices, icon: WalletCards },
  ];

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Financeiro"
        description="Acompanhe faturas, recebimentos e pendencias com dados reais."
        actions={
          <Dialog open={invoiceOpen} onOpenChange={setInvoiceOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                Nova fatura
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Nova fatura</DialogTitle>
                <DialogDescription>
                  Selecione um aluno e ajuste competencia, vencimento e valor quando necessario.
                </DialogDescription>
              </DialogHeader>
              <InvoiceForm
                students={students}
                selectedStudent={selectedStudent}
                selectedStudentId={selectedStudentId}
                onStudentChange={setSelectedStudentId}
                onSubmit={handleCreateInvoice}
                submitting={invoiceMutation.isPending}
              />
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {card.label}
              </CardTitle>
              <card.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight">{card.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Receita mensal</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenue}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="oklch(0.92 0.008 255)"
                  vertical={false}
                />
                <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  tickFormatter={(value) => `R$${Math.round(Number(value) / 1000)}k`}
                />
                <RTooltip formatter={(value: number) => formatBRL(value)} />
                <Legend />
                <Bar
                  dataKey="receita"
                  name="Receita"
                  fill="oklch(0.55 0.18 250)"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="previsto"
                  name="Previsto"
                  fill="oklch(0.85 0.05 250)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-medium">Faturas</h3>
            <p className="text-sm text-muted-foreground">
              {filteredInvoices.length} de {invoices.length} faturas
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={studentFilter}
                onChange={(event) => setStudentFilter(event.target.value)}
                placeholder="Filtrar por aluno"
                className="pl-9"
              />
            </div>
            <Select value={dueFilter} onValueChange={setDueFilter}>
              <SelectTrigger className="sm:w-52" aria-label="Filtrar por vencimento">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="until_current_month">Vencimento ate este mes</SelectItem>
                <SelectItem value="all">Todos os vencimentos</SelectItem>
                {dueMonthOptions.map((month) => (
                  <SelectItem key={month} value={month} className="capitalize">
                    {formatBillingPeriodLabel(month)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex rounded-md border border-border p-1">
              {filterOptions.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  variant={filter === option.value ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setFilter(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Aluno</TableHead>
              <TableHead>Referencia</TableHead>
              <TableHead>Vencimento</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Pago</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead className="text-right">Acoes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredInvoices.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-sm text-muted-foreground">
                  Nenhuma fatura encontrada.
                </TableCell>
              </TableRow>
            )}
            {filteredInvoices.map((invoice) => (
              <InvoiceRow
                key={invoice.id}
                invoice={invoice}
                paymentOpen={paymentInvoiceId === invoice.id}
                paymentSubmitting={paymentMutation.isPending}
                deleteSubmitting={deleteInvoiceMutation.isPending}
                onPaymentOpenChange={(open) => setPaymentInvoiceId(open ? invoice.id : null)}
                onPaymentSubmit={handleCreatePayment}
                onDelete={() => deleteInvoiceMutation.mutate(invoice)}
              />
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

const filterOptions: { value: FinancialFilter; label: string }[] = [
  { value: "open", label: "Abertas" },
  { value: "paid", label: "Pagas" },
  { value: "all", label: "Todas" },
];

function InvoiceForm({
  students,
  selectedStudent,
  selectedStudentId,
  onStudentChange,
  onSubmit,
  submitting,
}: {
  students: FinancialStudent[];
  selectedStudent: FinancialStudent | null;
  selectedStudentId: string;
  onStudentChange: (studentId: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitting: boolean;
}) {
  const billingPeriod = getCurrentBillingPeriod();
  const dueDate = selectedStudent
    ? buildDueDateFromBillingPeriod(billingPeriod, selectedStudent.due_day)
    : "";
  const amount = selectedStudent
    ? selectedStudent.lesson_price * selectedStudent.weekly_frequency * 4
    : 0;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Aluno" htmlFor="invoice_student_id">
          <Select
            name="student_id"
            value={selectedStudentId}
            onValueChange={onStudentChange}
            required
          >
            <SelectTrigger id="invoice_student_id">
              <SelectValue placeholder="Selecione um aluno" />
            </SelectTrigger>
            <SelectContent>
              {students.map((student) => (
                <SelectItem key={student.id} value={student.id}>
                  {student.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Competencia" htmlFor="invoice_billing_period">
          <Input
            key={`period_${selectedStudentId || "empty"}`}
            id="invoice_billing_period"
            name="billing_period"
            type="month"
            defaultValue={billingPeriod}
            required
          />
        </Field>
        <Field label="Vencimento" htmlFor="invoice_due_date">
          <Input
            key={`due_${selectedStudentId || "empty"}`}
            id="invoice_due_date"
            name="due_date"
            type="date"
            defaultValue={dueDate}
            required
          />
        </Field>
        <Field label="Valor" htmlFor="invoice_amount">
          <Input
            key={`amount_${selectedStudentId || "empty"}`}
            id="invoice_amount"
            name="amount_original"
            type="number"
            min="0"
            step="0.01"
            defaultValue={amount ? amount.toFixed(2) : ""}
            required
          />
        </Field>
        <Field label="Forma prevista" htmlFor="invoice_payment_method">
          <Select
            key={`method_${selectedStudentId || "empty"}`}
            name="payment_method"
            defaultValue={selectedStudent?.payment_method ?? "pix"}
            required
          >
            <SelectTrigger id="invoice_payment_method">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {paymentMethodOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Observacoes" htmlFor="invoice_notes">
        <Textarea id="invoice_notes" name="notes" rows={3} />
      </Field>
      <DialogFooter>
        <Button type="submit" disabled={submitting || students.length === 0}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Cadastrar fatura
        </Button>
      </DialogFooter>
    </form>
  );
}

function InvoiceRow({
  invoice,
  paymentOpen,
  paymentSubmitting,
  deleteSubmitting,
  onPaymentOpenChange,
  onPaymentSubmit,
  onDelete,
}: {
  invoice: FinancialInvoice;
  paymentOpen: boolean;
  paymentSubmitting: boolean;
  deleteSubmitting: boolean;
  onPaymentOpenChange: (open: boolean) => void;
  onPaymentSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onDelete: () => void;
}) {
  const student = invoice.students;
  const displayStatus = getDisplayInvoiceStatus(invoice);
  const balance = getInvoiceBalance(invoice);
  const hasPayments = (invoice.payments?.length ?? 0) > 0;

  return (
    <TableRow>
      <TableCell>
        {student ? (
          <Link to="/students/$id" params={{ id: student.id }} className="flex items-center gap-3">
            <Avatar className="h-9 w-9">
              <AvatarImage src={student.photo_display_url ?? undefined} />
              <AvatarFallback>{initials(student.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{student.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {student.email || student.level}
              </p>
            </div>
          </Link>
        ) : (
          <span className="text-sm text-muted-foreground">Aluno removido</span>
        )}
      </TableCell>
      <TableCell className="text-sm">Mensalidade {invoice.billing_period}</TableCell>
      <TableCell className="text-sm">{formatDate(invoice.due_date)}</TableCell>
      <TableCell>
        <InvoiceStatusBadge status={displayStatus} />
      </TableCell>
      <TableCell className="text-right font-medium">
        {formatBRL(getInvoiceNetAmount(invoice))}
      </TableCell>
      <TableCell className="text-right text-sm">{formatBRL(Number(invoice.amount_paid))}</TableCell>
      <TableCell className="text-right text-sm font-semibold">{formatBRL(balance)}</TableCell>
      <TableCell>
        <div className="flex justify-end gap-2">
          <Dialog open={paymentOpen} onOpenChange={onPaymentOpenChange}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                disabled={
                  displayStatus === "paid" || displayStatus === "canceled" || paymentSubmitting
                }
              >
                <Receipt className="h-4 w-4" />
                Registrar
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Registrar pagamento</DialogTitle>
                <DialogDescription>
                  Lance um pagamento para {student?.name ?? "o aluno"} em {invoice.billing_period}.
                </DialogDescription>
              </DialogHeader>
              <PaymentForm
                invoice={invoice}
                onSubmit={onPaymentSubmit}
                submitting={paymentSubmitting}
              />
            </DialogContent>
          </Dialog>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="icon" disabled={deleteSubmitting}>
                {deleteSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                <span className="sr-only">Excluir fatura</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir esta fatura?</AlertDialogTitle>
                <AlertDialogDescription>
                  A fatura de {student?.name ?? "aluno removido"} em {invoice.billing_period} sera
                  apagada permanentemente.
                  {hasPayments
                    ? " Os pagamentos registrados nesta fatura tambem serao removidos."
                    : ""}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleteSubmitting}>Cancelar</AlertDialogCancel>
                <AlertDialogAction disabled={deleteSubmitting} onClick={onDelete}>
                  {deleteSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Excluir
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </TableCell>
    </TableRow>
  );
}

function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  if (status === "paid") {
    return <Badge variant="secondary">{invoiceStatusLabels[status]}</Badge>;
  }

  if (status === "overdue" || status === "canceled") {
    return <Badge variant="destructive">{invoiceStatusLabels[status]}</Badge>;
  }

  return <Badge variant="outline">{invoiceStatusLabels[status]}</Badge>;
}

function PaymentForm({
  invoice,
  onSubmit,
  submitting,
}: {
  invoice: FinancialInvoice;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitting: boolean;
}) {
  const balance = getInvoiceBalance(invoice);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="invoice_id" value={invoice.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Valor" htmlFor={`payment_amount_${invoice.id}`}>
          <Input
            id={`payment_amount_${invoice.id}`}
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            defaultValue={Math.max(balance, 0.01).toFixed(2)}
            required
          />
        </Field>
        <Field label="Forma de pagamento" htmlFor={`payment_method_${invoice.id}`}>
          <Select name="payment_method" defaultValue={invoice.payment_method ?? "pix"} required>
            <SelectTrigger id={`payment_method_${invoice.id}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {paymentMethodOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Data" htmlFor={`payment_date_${invoice.id}`}>
          <Input
            id={`payment_date_${invoice.id}`}
            name="payment_date"
            type="date"
            defaultValue={getTodayInputDate()}
            required
          />
        </Field>
      </div>
      <Field label="Observacoes" htmlFor={`payment_notes_${invoice.id}`}>
        <Textarea id={`payment_notes_${invoice.id}`} name="notes" rows={3} />
      </Field>
      <DialogFooter>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Registrar pagamento
        </Button>
      </DialogFooter>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function getRequiredString(form: FormData, field: string) {
  return String(form.get(field) ?? "").trim();
}

function getOptionalString(form: FormData, field: string) {
  const value = getRequiredString(form, field);
  return value.length > 0 ? value : null;
}

function getCurrentBillingPeriod() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
}

function buildDueDateFromBillingPeriod(billingPeriod: string, dueDay: number) {
  const [yearText, monthText] = billingPeriod.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const lastDay = new Date(year, month, 0).getDate();
  const day = Math.min(dueDay, lastDay);

  return `${yearText}-${monthText}-${String(day).padStart(2, "0")}`;
}

function getMutationErrorMessage(error: unknown, fallback: string) {
  if (isSupabaseError(error) && error.code === "23505") {
    return "Ja existe uma fatura para este aluno nessa competencia.";
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isSupabaseError(error: unknown): error is { code: string } {
  return typeof error === "object" && error !== null && "code" in error;
}
