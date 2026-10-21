import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { formatBRL, initials } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import {
  createRecurringInvoicesForStudent,
  createStudent,
  levelOptions,
  listStudents,
  paymentMethodLabels,
  paymentMethodOptions,
  type Level,
  type PaymentMethod,
  type RecurringInvoiceStudent,
  type StudentInput,
} from "@/lib/students";

const EMPTY_STUDENTS: Awaited<ReturnType<typeof listStudents>> = [];

export const Route = createFileRoute("/students/")({
  head: () => ({ meta: [{ title: "Alunos - GenGlish" }] }),
  component: StudentsList,
});

function StudentsList() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [studentForRecurringInvoices, setStudentForRecurringInvoices] =
    useState<RecurringInvoiceStudent | null>(null);

  const studentsQuery = useQuery({
    queryKey: ["students"],
    queryFn: listStudents,
  });

  const students = studentsQuery.data ?? EMPTY_STUDENTS;
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const byStatus =
      statusFilter === "all"
        ? students
        : students.filter((student) => student.active === (statusFilter === "active"));
    if (!needle) return byStatus;

    return byStatus.filter((student) =>
      [student.name, student.email, student.phone, student.objective]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(needle)),
    );
  }, [q, statusFilter, students]);

  const activeCount = students.filter((student) => student.active).length;

  const createMutation = useMutation({
    mutationFn: createStudent,
    onSuccess: async (studentId, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["students"] });
      setStudentForRecurringInvoices({
        id: studentId,
        lesson_price: variables.lesson_price,
        weekly_frequency: variables.weekly_frequency,
        payment_method: variables.payment_method,
        due_day: variables.due_day,
      });
      setDialogOpen(false);
      toast.success("Aluno cadastrado.");
    },
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel cadastrar o aluno.";
      toast.error(message);
    },
  });

  const recurringInvoicesMutation = useMutation({
    mutationFn: (student: RecurringInvoiceStudent) => createRecurringInvoicesForStudent(student),
    onSuccess: async (createdCount, student) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["financial"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["student-profile", student.id] }),
      ]);
      setStudentForRecurringInvoices(null);
      toast.success(
        createdCount === 1
          ? "1 fatura recorrente lancada."
          : `${createdCount} faturas recorrentes lancadas.`,
      );
    },
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel lancar as faturas recorrentes.";
      toast.error(message);
    },
  });

  function handleCreateStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user) {
      toast.error("Entre na conta do professor antes de cadastrar alunos.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const payload: StudentInput = {
      teacher_id: user.id,
      name: getRequiredString(form, "name"),
      email: getOptionalString(form, "email"),
      phone: getRequiredString(form, "phone"),
      cpf_cnpj: getOptionalString(form, "cpf_cnpj"),
      photo_file: getOptionalFile(form, "photo_file"),
      birth_date: getOptionalString(form, "birth_date"),
      language: getOptionalString(form, "language") ?? "English",
      level: getRequiredString(form, "level") as Level,
      objective: getOptionalString(form, "objective"),
      lesson_price: Number(form.get("lesson_price")),
      weekly_frequency: Number(form.get("weekly_frequency")),
      payment_method: getRequiredString(form, "payment_method") as PaymentMethod,
      due_day: Number(form.get("due_day")),
      notes: getOptionalString(form, "notes"),
      guardian_name: getOptionalString(form, "guardian_name"),
      guardian_cpf: getOptionalString(form, "guardian_cpf"),
      guardian_phone: getOptionalString(form, "guardian_phone"),
      guardian_email: getOptionalString(form, "guardian_email"),
    };

    createMutation.mutate(payload);
  }

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Alunos"
        description={`${activeCount} ativos de ${students.length} cadastrados`}
        actions={
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                Novo aluno
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Novo aluno</DialogTitle>
                <DialogDescription>
                  Cadastre os dados principais para agenda, financeiro e historico do aluno.
                </DialogDescription>
              </DialogHeader>
              <StudentForm onSubmit={handleCreateStudent} submitting={createMutation.isPending} />
            </DialogContent>
          </Dialog>
        }
      />

      <AlertDialog
        open={studentForRecurringInvoices !== null}
        onOpenChange={(open) => {
          if (!open && !recurringInvoicesMutation.isPending) {
            setStudentForRecurringInvoices(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deseja lancar as faturas recorrentes?</AlertDialogTitle>
            <AlertDialogDescription>
              O sistema vai criar as proximas 12 mensalidades no contas a receber, a partir do
              proximo vencimento cadastrado para este aluno.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={recurringInvoicesMutation.isPending}>
              Nao
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={recurringInvoicesMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (studentForRecurringInvoices) {
                  recurringInvoicesMutation.mutate(studentForRecurringInvoices);
                }
              }}
            >
              {recurringInvoicesMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Sim
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar aluno..."
            value={q}
            onChange={(event) => setQ(event.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}
        >
          <SelectTrigger className="w-36" aria-label="Filtrar por status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="active">Ativos</SelectItem>
            <SelectItem value="inactive">Inativos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Aluno</TableHead>
              <TableHead>Nivel</TableHead>
              <TableHead>Objetivo</TableHead>
              <TableHead>Frequencia</TableHead>
              <TableHead className="text-right">Valor/aula</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {studentsQuery.isLoading && (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                  Carregando alunos...
                </TableCell>
              </TableRow>
            )}

            {studentsQuery.isError && (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-sm text-destructive">
                  Nao foi possivel carregar os alunos.
                </TableCell>
              </TableRow>
            )}

            {!studentsQuery.isLoading &&
              !studentsQuery.isError &&
              filtered.map((student) => (
                <TableRow key={student.id}>
                  <TableCell>
                    <Link
                      to="/students/$id"
                      params={{ id: student.id }}
                      className="flex items-center gap-3"
                    >
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={student.photo_display_url ?? undefined} />
                        <AvatarFallback>{initials(student.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{student.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {student.email || student.phone}
                        </p>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{student.level}</Badge>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                    {student.objective || "-"}
                  </TableCell>
                  <TableCell className="text-sm">{student.weekly_frequency}x/semana</TableCell>
                  <TableCell className="text-right text-sm font-medium">
                    {formatBRL(student.lesson_price)}
                  </TableCell>
                  <TableCell>
                    {student.active ? (
                      <Badge className="border-transparent bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15">
                        Ativo
                      </Badge>
                    ) : (
                      <Badge variant="outline">Inativo</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}

            {!studentsQuery.isLoading && !studentsQuery.isError && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                  Nenhum aluno encontrado.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function StudentForm({
  onSubmit,
  submitting,
}: {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitting: boolean;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Foto" htmlFor="photo_file">
          <Input id="photo_file" name="photo_file" type="file" accept="image/*" />
        </Field>
        <Field label="Nome" htmlFor="name">
          <Input id="name" name="name" autoComplete="name" required />
        </Field>
        <Field label="Telefone" htmlFor="phone">
          <Input id="phone" name="phone" autoComplete="tel" required />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" />
        </Field>
        <Field label="CPF/CNPJ" htmlFor="cpf_cnpj">
          <Input id="cpf_cnpj" name="cpf_cnpj" />
        </Field>
        <Field label="Nascimento" htmlFor="birth_date">
          <Input id="birth_date" name="birth_date" type="date" />
        </Field>
        <Field label="Idioma" htmlFor="language">
          <Input id="language" name="language" defaultValue="English" required />
        </Field>
        <Field label="Nivel" htmlFor="level">
          <Select name="level" defaultValue="A1" required>
            <SelectTrigger id="level">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {levelOptions.map((level) => (
                <SelectItem key={level} value={level}>
                  {level}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Forma de pagamento" htmlFor="payment_method">
          <Select name="payment_method" defaultValue="pix" required>
            <SelectTrigger id="payment_method">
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
        <Field label="Valor por aula" htmlFor="lesson_price">
          <Input id="lesson_price" name="lesson_price" type="number" min="0" step="0.01" required />
        </Field>
        <Field label="Frequencia semanal" htmlFor="weekly_frequency">
          <Input
            id="weekly_frequency"
            name="weekly_frequency"
            type="number"
            min="1"
            defaultValue="1"
            required
          />
        </Field>
        <Field label="Dia de vencimento" htmlFor="due_day">
          <Input
            id="due_day"
            name="due_day"
            type="number"
            min="1"
            max="31"
            defaultValue="10"
            required
          />
        </Field>
      </div>

      <fieldset className="space-y-3 rounded-lg border border-border p-4">
        <legend className="px-1 text-sm font-medium">Responsavel legal (opcional)</legend>
        <p className="text-xs text-muted-foreground">
          Preencha apenas se o aluno tiver um responsavel. Os dados aparecem nos contratos.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome do responsavel" htmlFor="guardian_name">
            <Input id="guardian_name" name="guardian_name" />
          </Field>
          <Field label="CPF do responsavel" htmlFor="guardian_cpf">
            <Input id="guardian_cpf" name="guardian_cpf" />
          </Field>
          <Field label="Telefone do responsavel" htmlFor="guardian_phone">
            <Input id="guardian_phone" name="guardian_phone" />
          </Field>
          <Field label="Email do responsavel" htmlFor="guardian_email">
            <Input id="guardian_email" name="guardian_email" type="email" />
          </Field>
        </div>
      </fieldset>

      <Field label="Objetivo" htmlFor="objective">
        <Textarea id="objective" name="objective" rows={3} />
      </Field>
      <Field label="Observacoes" htmlFor="notes">
        <Textarea id="notes" name="notes" rows={3} />
      </Field>

      <DialogFooter>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Cadastrar aluno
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

function getOptionalFile(form: FormData, field: string) {
  const value = form.get(field);
  return value instanceof File && value.size > 0 ? value : null;
}
