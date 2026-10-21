import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  Edit,
  FileText,
  Loader2,
  Mail,
  Phone,
  Plus,
  Receipt,
  ReceiptText,
  Target,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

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
import { ContractGeneratorDialog } from "@/components/contracts/ContractGeneratorDialog";
import { ContractsTable } from "@/components/contracts/ContractsTable";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { listContracts } from "@/lib/contracts";
import { formatBRL, formatDate, formatTime, initials } from "@/lib/format";
import {
  createInvoicePayment,
  createMonthlyInvoiceForStudent,
  getStudentProfileData,
  invoiceStatusLabels,
  lessonStatusLabels,
  levelOptions,
  makeupStatusLabels,
  materialTypeLabels,
  paymentMethodLabels,
  paymentMethodOptions,
  scheduleMakeupLesson,
  setStudentActive,
  updateStudent,
  type Invoice,
  type InvoiceStatus,
  type Level,
  type MakeupLesson,
  type Payment,
  type PaymentMethod,
  type PaymentInput,
  type Student,
  type StudentUpdateInput,
} from "@/lib/students";

export const Route = createFileRoute("/students/$id")({
  head: () => ({ meta: [{ title: "Aluno - GenGlish" }] }),
  component: StudentProfile,
});

function StudentProfile() {
  const { id } = Route.useParams();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<string | null>(null);
  const [makeupToSchedule, setMakeupToSchedule] = useState<MakeupLesson | null>(null);

  const profileQuery = useQuery({
    queryKey: ["student-profile", id],
    queryFn: () => getStudentProfileData(id),
  });

  const updateMutation = useMutation({
    mutationFn: ({ studentId, input }: { studentId: string; input: StudentUpdateInput }) =>
      updateStudent(studentId, input),
    onSuccess: async () => {
      await invalidateStudentData(queryClient, id);
      setEditOpen(false);
      toast.success("Aluno atualizado.");
    },
    onError: (error) => {
      toast.error(getMutationErrorMessage(error, "Nao foi possivel atualizar o aluno."));
    },
  });

  const activeMutation = useMutation({
    mutationFn: ({ studentId, active }: { studentId: string; active: boolean }) =>
      setStudentActive(studentId, active),
    onSuccess: async (deactivation) => {
      await invalidateStudentData(queryClient, id);

      if (!deactivation) {
        toast.success("Aluno ativado.");
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["schedule-lessons"] }),
        queryClient.invalidateQueries({ queryKey: ["financial"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      toast.success("Aluno inativado.", {
        description: `Canceladas: ${deactivation.canceledLessonsCount} aula(s), ${deactivation.canceledMakeupsCount} reposicao(oes) e ${deactivation.canceledInvoicesCount} fatura(s).`,
      });

      if (deactivation.googleFailedCount > 0) {
        toast.warning(
          `${deactivation.googleFailedCount} evento(s) nao foram removidos do Google Calendar.`,
        );
      }
    },
    onError: (error) => {
      toast.error(getMutationErrorMessage(error, "Nao foi possivel alterar o status do aluno."));
    },
  });

  const invoiceMutation = useMutation({
    mutationFn: (student: Student) => createMonthlyInvoiceForStudent(student),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["student-profile", id] });
      toast.success("Fatura do mes gerada.");
    },
    onError: (error) => {
      toast.error(getMutationErrorMessage(error, "Nao foi possivel gerar a fatura."));
    },
  });

  const paymentMutation = useMutation({
    mutationFn: createInvoicePayment,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["student-profile", id] });
      setPaymentInvoiceId(null);
      toast.success("Pagamento registrado.");
    },
    onError: (error) => {
      toast.error(getMutationErrorMessage(error, "Nao foi possivel registrar o pagamento."));
    },
  });

  const scheduleMakeupMutation = useMutation({
    mutationFn: ({
      makeupId,
      input,
    }: {
      makeupId: string;
      input: Parameters<typeof scheduleMakeupLesson>[1];
    }) => scheduleMakeupLesson(makeupId, input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["student-profile", id] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["schedule-lessons"] }),
      ]);
      setMakeupToSchedule(null);
      toast.success("Reposicao agendada.");
    },
    onError: (error) => {
      toast.error(getMutationErrorMessage(error, "Nao foi possivel agendar a reposicao."));
    },
  });

  if (profileQuery.isLoading) {
    return (
      <div className="grid min-h-[320px] place-items-center p-6 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando aluno...
        </span>
      </div>
    );
  }

  if (profileQuery.isError) {
    return (
      <div className="space-y-4 p-6">
        <BackLink />
        <Card>
          <CardContent className="py-8 text-sm text-destructive">
            Nao foi possivel carregar os dados do aluno.
          </CardContent>
        </Card>
      </div>
    );
  }

  const { student, lessons, invoices, payments, makeups, materialShares } = profileQuery.data;

  if (!student) {
    return (
      <div className="space-y-4 p-6">
        <BackLink />
        <Card>
          <CardContent className="py-8 text-sm text-muted-foreground">
            Aluno nao encontrado.
          </CardContent>
        </Card>
      </div>
    );
  }

  const now = new Date();
  const upcoming = lessons.filter((lesson) => new Date(lesson.start_time) >= now).slice(0, 5);
  const past = lessons
    .filter((lesson) => new Date(lesson.start_time) < now)
    .slice(-5)
    .reverse();
  const materials = materialShares.map((share) => share.materials).filter(Boolean);
  const paymentsByInvoice = groupPaymentsByInvoice(payments);

  function handleUpdateStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const input: StudentUpdateInput = {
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

    updateMutation.mutate({ studentId: student.id, input });
  }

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

  function handleScheduleMakeup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!makeupToSchedule) return;

    const form = new FormData(event.currentTarget);
    const date = getRequiredString(form, "date");
    const startTime = getRequiredString(form, "start_time");
    const duration = Number(form.get("duration"));
    const startDate = buildDateTime(date, startTime);
    const endDate = new Date(startDate.getTime() + duration * 60 * 1000);

    scheduleMakeupMutation.mutate({
      makeupId: makeupToSchedule.id,
      input: {
        student_id: makeupToSchedule.student_id,
        start_time: startDate.toISOString(),
        end_time: endDate.toISOString(),
        duration_minutes: duration,
        status: "makeup",
        notes: getOptionalString(form, "notes"),
      },
    });
  }

  return (
    <div className="space-y-6 p-6">
      <BackLink />

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <Avatar className="h-16 w-16">
          <AvatarImage src={student.photo_display_url ?? undefined} />
          <AvatarFallback>{initials(student.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold">{student.name}</h1>
            <Badge variant="secondary">{student.level}</Badge>
            {student.active ? (
              <Badge className="border-transparent bg-emerald-500/10 text-emerald-700">Ativo</Badge>
            ) : (
              <Badge variant="outline">Inativo</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {student.objective || "Sem objetivo cadastrado."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Edit className="h-4 w-4" />
                Editar
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Editar aluno</DialogTitle>
                <DialogDescription>
                  Atualize dados de contato, plano, pagamento e observacoes do aluno.
                </DialogDescription>
              </DialogHeader>
              <StudentEditForm
                student={student}
                onSubmit={handleUpdateStudent}
                submitting={updateMutation.isPending}
              />
            </DialogContent>
          </Dialog>
          <Button
            variant="outline"
            onClick={() => invoiceMutation.mutate(student)}
            disabled={invoiceMutation.isPending}
          >
            {invoiceMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ReceiptText className="h-4 w-4" />
            )}
            Gerar fatura
          </Button>
          {student.active ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={activeMutation.isPending}>
                  {activeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Inativar
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Inativar {student.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    As aulas futuras, as reposicoes pendentes e as faturas sem pagamento com
                    vencimento a partir de hoje serao canceladas. Aulas passadas, pagamentos e
                    faturas atrasadas ou parcialmente pagas serao mantidos.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => activeMutation.mutate({ studentId: student.id, active: false })}
                  >
                    Inativar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : (
            <Button
              variant="secondary"
              onClick={() => activeMutation.mutate({ studentId: student.id, active: true })}
              disabled={activeMutation.isPending}
            >
              {activeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Ativar
            </Button>
          )}
          <Button variant="outline" asChild disabled={!student.email}>
            <a href={student.email ? `mailto:${student.email}` : undefined}>
              <Mail className="h-4 w-4" />
              Email
            </a>
          </Button>
          <Button asChild>
            <a href={buildWhatsappUrl(student.phone)} target="_blank" rel="noreferrer">
              <Phone className="h-4 w-4" />
              WhatsApp
            </a>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="data">
        <TabsList>
          <TabsTrigger value="data">Dados</TabsTrigger>
          <TabsTrigger value="financial">Financeiro</TabsTrigger>
          <TabsTrigger value="schedule">Agenda</TabsTrigger>
          <TabsTrigger value="contracts">Contratos</TabsTrigger>
          <TabsTrigger value="materials">Materiais</TabsTrigger>
          <TabsTrigger value="progress">Evolucao</TabsTrigger>
        </TabsList>

        <TabsContent value="data" className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contato</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Email" value={student.email} />
              <Row label="Telefone" value={student.phone} />
              <Row label="Nascimento" value={student.birth_date} />
              <Row label="CPF/CNPJ" value={student.cpf_cnpj} />
            </CardContent>
          </Card>
          {student.guardian_name && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Responsavel legal</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <Row label="Nome" value={student.guardian_name} />
                <Row label="CPF" value={student.guardian_cpf} />
                <Row label="Telefone" value={student.guardian_phone} />
                <Row label="Email" value={student.guardian_email} />
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Aulas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Idioma" value={student.language} />
              <Row label="Nivel" value={student.level} />
              <Row label="Frequencia" value={`${student.weekly_frequency}x/semana`} />
              <Row label="Objetivo" value={student.objective} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pagamento</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Valor/aula" value={formatBRL(student.lesson_price)} />
              <Row label="Forma" value={paymentMethodLabels[student.payment_method]} />
              <Row label="Vencimento" value={`Dia ${student.due_day}`} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Observacoes</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {student.notes || "Nenhuma observacao cadastrada."}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financial">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contas a receber</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {invoices.length === 0 && (
                <p className="py-4 text-sm text-muted-foreground">Nenhuma fatura cadastrada.</p>
              )}
              {invoices.map((invoice) => (
                <div key={invoice.id} className="space-y-3 py-4 first:pt-0">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm font-medium">Mensalidade {invoice.billing_period}</p>
                      <p className="text-xs text-muted-foreground">
                        Vence em {formatDate(invoice.due_date)}
                        {invoice.payment_method
                          ? ` - ${paymentMethodLabels[invoice.payment_method]}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                      <InvoiceBadge status={invoice.status} />
                      <InvoiceAmounts invoice={invoice} />
                      <Dialog
                        open={paymentInvoiceId === invoice.id}
                        onOpenChange={(open) => setPaymentInvoiceId(open ? invoice.id : null)}
                      >
                        <DialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={invoice.status === "paid" || paymentMutation.isPending}
                          >
                            <Receipt className="h-4 w-4" />
                            Registrar pagamento
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Registrar pagamento</DialogTitle>
                            <DialogDescription>
                              Lance um pagamento para a mensalidade {invoice.billing_period}.
                            </DialogDescription>
                          </DialogHeader>
                          <PaymentForm
                            invoice={invoice}
                            onSubmit={handleCreatePayment}
                            submitting={paymentMutation.isPending}
                          />
                        </DialogContent>
                      </Dialog>
                    </div>
                  </div>
                  <InvoicePayments payments={paymentsByInvoice.get(invoice.id) ?? []} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule" className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Proximas aulas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {upcoming.length === 0 && (
                <p className="text-sm text-muted-foreground">Nada agendado.</p>
              )}
              {upcoming.map((lesson) => (
                <div
                  key={lesson.id}
                  className="flex items-center justify-between rounded-md border border-border p-3 text-sm"
                >
                  <span>
                    <Calendar className="mr-2 inline h-4 w-4 text-muted-foreground" />
                    {formatDate(lesson.start_time)} - {formatTime(lesson.start_time)}
                  </span>
                  <Badge variant="outline">{lessonStatusLabels[lesson.status]}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Historico recente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {past.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhuma aula concluida.</p>
              )}
              {past.map((lesson) => (
                <div
                  key={lesson.id}
                  className="flex items-center justify-between rounded-md border border-border p-3 text-sm"
                >
                  <span>
                    {formatDate(lesson.start_time)} - {formatTime(lesson.start_time)}
                  </span>
                  <Badge variant="secondary">{lessonStatusLabels[lesson.status]}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Reposicoes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {makeups.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhuma reposicao.</p>
              )}
              {makeups.map((makeup) => (
                <div
                  key={makeup.id}
                  className="flex flex-col gap-3 rounded-md border border-border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">Original: {formatDate(makeup.original_date)}</p>
                    <p className="text-xs text-muted-foreground">
                      {makeup.scheduled_date
                        ? `Agendada para ${formatDate(makeup.scheduled_date)} - ${formatTime(makeup.scheduled_date)}`
                        : "Ainda sem data de reposicao"}
                      {makeup.reason ? ` - ${makeup.reason}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Badge variant={makeup.status === "pending" ? "outline" : "secondary"}>
                      {makeupStatusLabels[makeup.status]}
                    </Badge>
                    {makeup.status === "pending" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setMakeupToSchedule(makeup)}
                      >
                        <CalendarPlus className="h-4 w-4" />
                        {makeup.scheduled_date ? "Reagendar" : "Agendar"}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contracts">
          <StudentContracts studentId={student.id} />
        </TabsContent>

        <TabsContent value="materials">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Materiais compartilhados</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {materials.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhum material compartilhado.</p>
              )}
              {materials.map((material) => (
                <div
                  key={material.id}
                  className="flex items-start gap-3 rounded-lg border border-border p-3"
                >
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-muted">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{material.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {materialTypeLabels[material.type]} - {formatBytes(material.size_bytes)}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="progress" className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Target className="h-4 w-4" />
                Objetivos
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {student.objective || "Sem objetivo cadastrado."}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4" />
                Notas do professor
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {student.notes || "Nenhuma nota cadastrada."}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={!!makeupToSchedule} onOpenChange={(open) => !open && setMakeupToSchedule(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Agendar reposicao</DialogTitle>
            <DialogDescription>
              Escolha quando a aula pendente sera feita. A aula original foi em{" "}
              {makeupToSchedule ? formatDate(makeupToSchedule.original_date) : ""}.
            </DialogDescription>
          </DialogHeader>
          {makeupToSchedule && (
            <MakeupScheduleForm
              makeup={makeupToSchedule}
              onSubmit={handleScheduleMakeup}
              submitting={scheduleMakeupMutation.isPending}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StudentContracts({ studentId }: { studentId: string }) {
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const contractsQuery = useQuery({
    queryKey: ["contracts", "student", studentId],
    queryFn: () => listContracts(studentId),
  });

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center justify-between gap-3 border-b border-border p-4">
        <h3 className="font-medium">Contratos</h3>
        <Button size="sm" onClick={() => setGeneratorOpen(true)}>
          <Plus className="h-4 w-4" />
          Novo contrato
        </Button>
      </div>
      {contractsQuery.isLoading && (
        <p className="p-6 text-sm text-muted-foreground">Carregando contratos...</p>
      )}
      {contractsQuery.isError && (
        <p className="p-6 text-sm text-destructive">Nao foi possivel carregar os contratos.</p>
      )}
      {contractsQuery.isSuccess && (
        <ContractsTable
          contracts={contractsQuery.data}
          showStudent={false}
          emptyMessage="Nenhum contrato gerado para este aluno."
        />
      )}
      <ContractGeneratorDialog
        open={generatorOpen}
        onOpenChange={setGeneratorOpen}
        defaultStudentId={studentId}
      />
    </Card>
  );
}

function BackLink() {
  return (
    <Link
      to="/students"
      className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      Voltar para alunos
    </Link>
  );
}

function Row({ label, value }: { label: string; value: string | number | null }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-2 last:border-0 last:pb-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value || "-"}</span>
    </div>
  );
}

function InvoiceAmounts({ invoice }: { invoice: Invoice }) {
  const balance = getInvoiceBalance(invoice);

  return (
    <div className="grid min-w-44 grid-cols-3 gap-2 text-right text-xs">
      <div>
        <p className="text-muted-foreground">Total</p>
        <p className="font-medium">{formatBRL(getInvoiceNetAmount(invoice))}</p>
      </div>
      <div>
        <p className="text-muted-foreground">Pago</p>
        <p className="font-medium">{formatBRL(invoice.amount_paid)}</p>
      </div>
      <div>
        <p className="text-muted-foreground">Saldo</p>
        <p className="font-semibold">{formatBRL(balance)}</p>
      </div>
    </div>
  );
}

function InvoicePayments({ payments }: { payments: Payment[] }) {
  if (payments.length === 0) {
    return <p className="text-xs text-muted-foreground">Nenhum pagamento registrado.</p>;
  }

  return (
    <div className="rounded-md border border-border/70">
      {payments.map((payment) => (
        <div
          key={payment.id}
          className="flex items-center justify-between gap-3 border-b border-border/70 px-3 py-2 text-sm last:border-0"
        >
          <div>
            <p className="font-medium">{formatBRL(payment.amount)}</p>
            <p className="text-xs text-muted-foreground">
              {formatDate(payment.payment_date)} - {paymentMethodLabels[payment.payment_method]}
            </p>
          </div>
          {payment.notes && (
            <p className="max-w-xs truncate text-xs text-muted-foreground">{payment.notes}</p>
          )}
        </div>
      ))}
    </div>
  );
}

function PaymentForm({
  invoice,
  onSubmit,
  submitting,
}: {
  invoice: Invoice;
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

function MakeupScheduleForm({
  makeup,
  onSubmit,
  submitting,
}: {
  makeup: MakeupLesson;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitting: boolean;
}) {
  const defaultDate = makeup.scheduled_date
    ? toInputDate(new Date(makeup.scheduled_date))
    : getTodayInputDate();
  const defaultTime = makeup.scheduled_date
    ? toInputTime(new Date(makeup.scheduled_date))
    : toInputTime(new Date(makeup.original_date));

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Data" htmlFor="makeup_date">
          <Input id="makeup_date" name="date" type="date" defaultValue={defaultDate} required />
        </Field>
        <Field label="Horario" htmlFor="makeup_start_time">
          <Input
            id="makeup_start_time"
            name="start_time"
            type="time"
            step="900"
            defaultValue={defaultTime}
            required
          />
        </Field>
        <Field label="Duracao" htmlFor="makeup_duration">
          <Select name="duration" defaultValue="60" required>
            <SelectTrigger id="makeup_duration">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["45", "60", "90", "120"].map((duration) => (
                <SelectItem key={duration} value={duration}>
                  {duration} minutos
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Observacoes" htmlFor="makeup_notes">
        <Textarea
          id="makeup_notes"
          name="notes"
          rows={3}
          defaultValue={`Reposicao da aula de ${formatDate(makeup.original_date)}`}
        />
      </Field>
      <DialogFooter>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Agendar reposicao
        </Button>
      </DialogFooter>
    </form>
  );
}

function StudentEditForm({
  student,
  onSubmit,
  submitting,
}: {
  student: Student;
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
          <Input id="name" name="name" defaultValue={student.name} autoComplete="name" required />
        </Field>
        <Field label="Telefone" htmlFor="phone">
          <Input id="phone" name="phone" defaultValue={student.phone} autoComplete="tel" required />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            defaultValue={student.email ?? ""}
            autoComplete="email"
          />
        </Field>
        <Field label="CPF/CNPJ" htmlFor="cpf_cnpj">
          <Input id="cpf_cnpj" name="cpf_cnpj" defaultValue={student.cpf_cnpj ?? ""} />
        </Field>
        <Field label="Nascimento" htmlFor="birth_date">
          <Input
            id="birth_date"
            name="birth_date"
            type="date"
            defaultValue={student.birth_date ?? ""}
          />
        </Field>
        <Field label="Idioma" htmlFor="language">
          <Input id="language" name="language" defaultValue={student.language} required />
        </Field>
        <Field label="Nivel" htmlFor="level">
          <Select name="level" defaultValue={student.level} required>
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
          <Select name="payment_method" defaultValue={student.payment_method} required>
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
          <Input
            id="lesson_price"
            name="lesson_price"
            type="number"
            min="0"
            step="0.01"
            defaultValue={student.lesson_price}
            required
          />
        </Field>
        <Field label="Frequencia semanal" htmlFor="weekly_frequency">
          <Input
            id="weekly_frequency"
            name="weekly_frequency"
            type="number"
            min="1"
            defaultValue={student.weekly_frequency}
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
            defaultValue={student.due_day}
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
            <Input
              id="guardian_name"
              name="guardian_name"
              defaultValue={student.guardian_name ?? ""}
            />
          </Field>
          <Field label="CPF do responsavel" htmlFor="guardian_cpf">
            <Input id="guardian_cpf" name="guardian_cpf" defaultValue={student.guardian_cpf ?? ""} />
          </Field>
          <Field label="Telefone do responsavel" htmlFor="guardian_phone">
            <Input
              id="guardian_phone"
              name="guardian_phone"
              defaultValue={student.guardian_phone ?? ""}
            />
          </Field>
          <Field label="Email do responsavel" htmlFor="guardian_email">
            <Input
              id="guardian_email"
              name="guardian_email"
              type="email"
              defaultValue={student.guardian_email ?? ""}
            />
          </Field>
        </div>
      </fieldset>

      <Field label="Objetivo" htmlFor="objective">
        <Textarea id="objective" name="objective" rows={3} defaultValue={student.objective ?? ""} />
      </Field>
      <Field label="Observacoes" htmlFor="notes">
        <Textarea id="notes" name="notes" rows={3} defaultValue={student.notes ?? ""} />
      </Field>

      <DialogFooter>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Salvar alteracoes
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
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function InvoiceBadge({ status }: { status: InvoiceStatus }) {
  if (status === "paid") {
    return <Badge variant="secondary">{invoiceStatusLabels[status]}</Badge>;
  }

  if (status === "overdue" || status === "canceled") {
    return <Badge variant="destructive">{invoiceStatusLabels[status]}</Badge>;
  }

  return <Badge variant="outline">{invoiceStatusLabels[status]}</Badge>;
}

function buildWhatsappUrl(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.startsWith("55") ? digits : `55${digits}`}`;
}

function formatBytes(size: number | null) {
  if (!size) return "Tamanho nao informado";

  const mb = size / 1024 / 1024;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;

  return `${Math.round(size / 1024)} KB`;
}

function groupPaymentsByInvoice(payments: Payment[]) {
  return payments.reduce((grouped, payment) => {
    const invoicePayments = grouped.get(payment.invoice_id) ?? [];
    invoicePayments.push(payment);
    grouped.set(payment.invoice_id, invoicePayments);

    return grouped;
  }, new Map<string, Payment[]>());
}

function getInvoiceNetAmount(invoice: Invoice) {
  return invoice.amount_original - invoice.discount + invoice.interest + invoice.fine;
}

function getInvoiceBalance(invoice: Invoice) {
  return Math.max(getInvoiceNetAmount(invoice) - invoice.amount_paid, 0);
}

function getTodayInputDate() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate(),
  ).padStart(2, "0")}`;
}

function buildDateTime(date: string, time: string) {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(year!, month! - 1, day!, hours, minutes, 0, 0);
}

function toInputDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

function toInputTime(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

async function invalidateStudentData(
  queryClient: ReturnType<typeof useQueryClient>,
  studentId: string,
) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["student-profile", studentId] }),
    queryClient.invalidateQueries({ queryKey: ["students"] }),
  ]);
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

function getMutationErrorMessage(error: unknown, fallback: string) {
  if (isSupabaseError(error) && error.code === "23505") {
    return "Ja existe uma fatura para este aluno neste mes.";
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

function isSupabaseError(error: unknown): error is { code: string } {
  return typeof error === "object" && error !== null && "code" in error;
}
