import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Download, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { ContractPreview } from "@/components/contracts/ContractPreview";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { useAuth } from "@/lib/auth";
import {
  buildContractFields,
  buildInitialContractValues,
  contractPlaceholderGroups,
  createContract,
  createContractTemplate,
  DEFAULT_CONTRACT_TEMPLATE,
  generateContractPdf,
  getLatestLessonDuration,
  listContractTemplates,
  renderContractBody,
  toInputDate,
  type ContractFieldKey,
  type ContractFormValues,
} from "@/lib/contracts";
import { listStudents } from "@/lib/students";
import { getTeacherProfile } from "@/lib/teachers";

export function ContractGeneratorDialog({
  open,
  onOpenChange,
  defaultStudentId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStudentId?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Novo contrato</DialogTitle>
          <DialogDescription>
            Escolha o aluno e o modelo. Os dados sao preenchidos automaticamente e podem ser
            ajustados so para este contrato.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so every new contract starts from a clean form. */}
        <ContractGenerator defaultStudentId={defaultStudentId} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ContractGenerator({
  defaultStudentId,
  onDone,
}: {
  defaultStudentId?: string;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [studentId, setStudentId] = useState(defaultStudentId ?? "");
  const [templateId, setTemplateId] = useState("");
  const [values, setValues] = useState<ContractFormValues | null>(null);
  const [loadingStudent, setLoadingStudent] = useState(false);

  const studentsQuery = useQuery({ queryKey: ["students"], queryFn: listStudents });
  const templatesQuery = useQuery({
    queryKey: ["contract-templates"],
    queryFn: listContractTemplates,
  });
  const teacherQuery = useQuery({
    queryKey: ["teacher-profile", user?.id],
    queryFn: () => getTeacherProfile(user!.id),
    enabled: Boolean(user),
  });

  const students = useMemo(
    () =>
      (studentsQuery.data ?? []).filter((student) => student.active || student.id === studentId),
    [studentsQuery.data, studentId],
  );
  const templates = useMemo(
    () => (templatesQuery.data ?? []).filter((template) => template.active),
    [templatesQuery.data],
  );
  const student = students.find((item) => item.id === studentId) ?? null;
  const template = templates.find((item) => item.id === templateId) ?? null;
  const teacher = teacherQuery.data ?? null;
  const ready = studentsQuery.isSuccess && templatesQuery.isSuccess && teacherQuery.isSuccess;

  useEffect(() => {
    if (templateId || templates.length === 0) return;
    setTemplateId((templates.find((item) => item.is_default) ?? templates[0]!).id);
  }, [templateId, templates]);

  useEffect(() => {
    if (!ready || !student) return;

    let canceled = false;
    setLoadingStudent(true);
    getLatestLessonDuration(student.id)
      .catch(() => 60)
      .then((duration) => {
        if (!canceled) setValues(buildInitialContractValues(teacher, student, duration));
      })
      .finally(() => {
        if (!canceled) setLoadingStudent(false);
      });

    return () => {
      canceled = true;
    };
    // Refill only when another student is picked, never while the teacher is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, student?.id]);

  const fields = useMemo(() => (values ? buildContractFields(values) : null), [values]);
  const renderedBody = template && fields ? renderContractBody(template.body, fields) : "";
  const missingFields = useMemo(
    () => (template && fields ? getMissingFields(template.body, fields) : []),
    [template, fields],
  );

  const createDefaultTemplateMutation = useMutation({
    mutationFn: () => createContractTemplate(user!.id, DEFAULT_CONTRACT_TEMPLATE, true),
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: ["contract-templates"] });
      setTemplateId(id);
      toast.success("Modelo padrao criado.");
    },
    onError: (error) => toast.error(getErrorMessage(error, "Nao foi possivel criar o modelo.")),
  });

  const saveMutation = useMutation({
    mutationFn: async ({ download }: { download: boolean }) => {
      if (!user || !student || !template || !values || !fields) {
        throw new Error("Escolha o aluno e o modelo do contrato.");
      }

      const contract = await createContract({
        teacher_id: user.id,
        student_id: student.id,
        template_id: template.id,
        template_name: template.name,
        status: "draft",
        title: template.title,
        body: renderedBody,
        fields,
        start_date: values.data_inicio || null,
        contract_date: values.data_contrato || toInputDate(new Date()),
      });

      if (download) await generateContractPdf(contract, student.name);

      return contract;
    },
    onSuccess: async (_contract, { download }) => {
      await queryClient.invalidateQueries({ queryKey: ["contracts"] });
      toast.success(download ? "Contrato salvo e PDF gerado." : "Contrato salvo como rascunho.");
      onDone();
    },
    onError: (error) => toast.error(getErrorMessage(error, "Nao foi possivel salvar o contrato.")),
  });

  function setValue(key: ContractFieldKey, value: string) {
    setValues((current) => (current ? { ...current, [key]: value } : current));
  }

  if (!ready) {
    if (studentsQuery.isError || templatesQuery.isError || teacherQuery.isError) {
      return (
        <p className="py-8 text-center text-sm text-destructive">
          Nao foi possivel carregar os dados. Verifique se o script de contratos foi executado no
          Supabase.
        </p>
      );
    }

    return (
      <div className="grid min-h-[200px] place-items-center text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando...
        </span>
      </div>
    );
  }

  if (templates.length === 0) {
    return (
      <div className="space-y-4 py-6 text-center">
        <p className="text-sm text-muted-foreground">
          Voce ainda nao tem nenhum modelo de contrato ativo.
        </p>
        <Button
          onClick={() => createDefaultTemplateMutation.mutate()}
          disabled={createDefaultTemplateMutation.isPending}
        >
          {createDefaultTemplateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Criar modelo padrao de aulas particulares
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Aluno" htmlFor="contract_student">
          <Select value={studentId} onValueChange={setStudentId}>
            <SelectTrigger id="contract_student">
              <SelectValue placeholder="Selecione o aluno" />
            </SelectTrigger>
            <SelectContent>
              {students.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Modelo" htmlFor="contract_template">
          <Select value={templateId} onValueChange={setTemplateId}>
            <SelectTrigger id="contract_template">
              <SelectValue placeholder="Selecione o modelo" />
            </SelectTrigger>
            <SelectContent>
              {templates.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                  {item.is_default ? " (padrao)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      {!teacher?.cpf_cnpj && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Seu CPF ainda nao esta cadastrado. Preencha abaixo ou salve em{" "}
            <Link to="/settings" className="font-medium underline">
              Configuracoes
            </Link>{" "}
            para que ele venha automaticamente nos proximos contratos.
          </AlertDescription>
        </Alert>
      )}

      {!student && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Selecione um aluno para preencher o contrato.
        </p>
      )}

      {student && (loadingStudent || !values) && (
        <div className="grid min-h-[160px] place-items-center text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      )}

      {student && !loadingStudent && values && fields && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <FieldGroup title="Condicoes da contratacao">
              <Field label="Dias e horarios" htmlFor="dias_horarios">
                <Input
                  id="dias_horarios"
                  value={values.dias_horarios}
                  onChange={(event) => setValue("dias_horarios", event.target.value)}
                  placeholder="Ex.: tercas e quintas, das 19h as 20h"
                  autoFocus
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Frequencia semanal (aulas)" htmlFor="frequencia_semanal">
                  <Input
                    id="frequencia_semanal"
                    value={values.frequencia_semanal}
                    onChange={(event) => setValue("frequencia_semanal", event.target.value)}
                  />
                </Field>
                <Field label="Duracao de cada aula" htmlFor="duracao_aula">
                  <Input
                    id="duracao_aula"
                    value={values.duracao_aula}
                    onChange={(event) => setValue("duracao_aula", event.target.value)}
                  />
                </Field>
                <Field label="Valor por aula (R$)" htmlFor="valor_aula">
                  <Input
                    id="valor_aula"
                    type="number"
                    min="0"
                    step="0.01"
                    value={values.valor_aula}
                    onChange={(event) => setValue("valor_aula", event.target.value)}
                  />
                </Field>
                <Field label="Mensalidade (R$)" htmlFor="mensalidade">
                  <Input
                    id="mensalidade"
                    type="number"
                    min="0"
                    step="0.01"
                    value={values.mensalidade}
                    onChange={(event) => setValue("mensalidade", event.target.value)}
                  />
                </Field>
                <Field label="Data de pagamento" htmlFor="dia_pagamento">
                  <Input
                    id="dia_pagamento"
                    value={values.dia_pagamento}
                    onChange={(event) => setValue("dia_pagamento", event.target.value)}
                  />
                </Field>
                <Field label="Forma de pagamento" htmlFor="forma_pagamento">
                  <Input
                    id="forma_pagamento"
                    value={values.forma_pagamento}
                    onChange={(event) => setValue("forma_pagamento", event.target.value)}
                  />
                </Field>
                <Field label="Inicio das aulas" htmlFor="data_inicio">
                  <Input
                    id="data_inicio"
                    type="date"
                    value={values.data_inicio}
                    onChange={(event) => setValue("data_inicio", event.target.value)}
                  />
                </Field>
                <Field label="Data do contrato" htmlFor="data_contrato">
                  <Input
                    id="data_contrato"
                    type="date"
                    value={values.data_contrato}
                    onChange={(event) => setValue("data_contrato", event.target.value)}
                  />
                </Field>
              </div>
              <p className="text-xs text-muted-foreground">
                Mensalidade sugerida: valor por aula x frequencia semanal x 4 semanas.
              </p>
            </FieldGroup>

            <PersonFields title="Aluno(a)" prefix="aluno" values={values} onChange={setValue} />
            <PersonFields
              title="Responsavel legal (opcional)"
              prefix="responsavel"
              values={values}
              onChange={setValue}
              hint="Deixe o nome em branco para o contrato sair sem responsavel."
            />
            <PersonFields
              title="Professor(a)"
              prefix="professor"
              values={values}
              onChange={setValue}
            />
          </div>

          <div className="space-y-3 lg:sticky lg:top-0 lg:self-start">
            <p className="text-sm font-medium">Previa</p>
            {missingFields.length > 0 && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Campos vazios no contrato: {missingFields.join(", ")}.
                </AlertDescription>
              </Alert>
            )}
            <div className="max-h-[60vh] overflow-y-auto rounded-lg">
              {template && (
                <ContractPreview title={template.title} body={renderedBody} fields={fields} />
              )}
            </div>
          </div>
        </div>
      )}

      <DialogFooter className="gap-2">
        <Button
          variant="outline"
          onClick={() => saveMutation.mutate({ download: false })}
          disabled={!values || !template || saveMutation.isPending}
        >
          {saveMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Salvar rascunho
        </Button>
        <Button
          onClick={() => saveMutation.mutate({ download: true })}
          disabled={!values || !template || saveMutation.isPending}
        >
          {saveMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Salvar e baixar PDF
        </Button>
      </DialogFooter>
    </div>
  );
}

function PersonFields({
  title,
  prefix,
  values,
  onChange,
  hint,
}: {
  title: string;
  prefix: "aluno" | "responsavel" | "professor";
  values: ContractFormValues;
  onChange: (key: ContractFieldKey, value: string) => void;
  hint?: string;
}) {
  const inputs: { suffix: "nome" | "cpf" | "telefone" | "email"; label: string }[] = [
    { suffix: "nome", label: "Nome" },
    { suffix: "cpf", label: "CPF" },
    { suffix: "telefone", label: "Telefone/WhatsApp" },
    { suffix: "email", label: "Email" },
  ];

  return (
    <FieldGroup title={title} hint={hint}>
      <div className="grid gap-4 sm:grid-cols-2">
        {inputs.map(({ suffix, label }) => {
          const key = `${prefix}_${suffix}` as ContractFieldKey;
          return (
            <Field key={key} label={label} htmlFor={key}>
              <Input
                id={key}
                value={values[key]}
                onChange={(event) => onChange(key, event.target.value)}
              />
            </Field>
          );
        })}
      </div>
    </FieldGroup>
  );
}

function FieldGroup({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="space-y-3 rounded-lg border border-border p-4">
      <legend className="px-1 text-sm font-medium">{title}</legend>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {children}
    </fieldset>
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

const placeholderLabels = new Map(
  contractPlaceholderGroups.flatMap(({ group, items }) =>
    items.map((item) => [item.key, `${item.label} (${group.toLowerCase()})`] as const),
  ),
);

// Checks the placeholders used in the template plus the fields printed by the parties
// and signatures blocks. Guardian fields only count when a guardian name was filled in.
function getMissingFields(body: string, fields: ReturnType<typeof buildContractFields>) {
  const used = new Set([
    ...Array.from(body.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g), (match) => match[1] as string),
    ...Object.keys(fields).filter((key) => /^(professor|aluno|responsavel)_/.test(key)),
    "data_contrato",
  ]);
  const hasGuardian = fields.responsavel_nome.length > 0;

  return Array.from(used)
    .filter((key): key is ContractFieldKey => key in fields)
    .filter((key) => hasGuardian || !key.startsWith("responsavel_"))
    .filter((key) => !fields[key])
    .map((key) => placeholderLabels.get(key) ?? key);
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}
