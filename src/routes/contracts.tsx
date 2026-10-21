import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Copy,
  FilePlus2,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { ContractGeneratorDialog } from "@/components/contracts/ContractGeneratorDialog";
import { ContractsTable } from "@/components/contracts/ContractsTable";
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
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { useAuth } from "@/lib/auth";
import {
  contractPlaceholderGroups,
  contractStatusOptions,
  createContractTemplate,
  DEFAULT_CONTRACT_TEMPLATE,
  deleteContractTemplate,
  listContracts,
  listContractTemplates,
  PARTIES_BLOCK,
  setContractTemplateActive,
  setDefaultContractTemplate,
  SIGNATURES_BLOCK,
  updateContractTemplate,
  type Contract,
  type ContractStatus,
  type ContractTemplate,
  type ContractTemplateInput,
} from "@/lib/contracts";

const EMPTY_CONTRACTS: Contract[] = [];
const EMPTY_TEMPLATES: ContractTemplate[] = [];

export const Route = createFileRoute("/contracts")({
  head: () => ({ meta: [{ title: "Contratos - GenGlish" }] }),
  component: Contracts,
});

function Contracts() {
  const [generatorOpen, setGeneratorOpen] = useState(false);

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Contratos"
        description="Gere contratos a partir dos seus modelos e acompanhe o status de cada um."
        actions={
          <Button onClick={() => setGeneratorOpen(true)}>
            <Plus className="h-4 w-4" />
            Novo contrato
          </Button>
        }
      />

      <Tabs defaultValue="contracts">
        <TabsList>
          <TabsTrigger value="contracts">Contratos</TabsTrigger>
          <TabsTrigger value="templates">Modelos</TabsTrigger>
        </TabsList>
        <TabsContent value="contracts">
          <ContractsTab />
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesTab />
        </TabsContent>
      </Tabs>

      <ContractGeneratorDialog open={generatorOpen} onOpenChange={setGeneratorOpen} />
    </div>
  );
}

function ContractsTab() {
  const [studentFilter, setStudentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<ContractStatus | "all">("all");

  const contractsQuery = useQuery({
    queryKey: ["contracts", "all"],
    queryFn: () => listContracts(),
  });

  const contracts = contractsQuery.data ?? EMPTY_CONTRACTS;
  const filteredContracts = useMemo(() => {
    const needle = normalizeSearch(studentFilter);

    return contracts.filter((contract) => {
      const studentName = contract.students?.name ?? contract.fields.aluno_nome;
      const matchesStudent = !needle || normalizeSearch(studentName).includes(needle);
      const matchesStatus = statusFilter === "all" || contract.status === statusFilter;
      return matchesStudent && matchesStatus;
    });
  }, [contracts, studentFilter, statusFilter]);

  if (contractsQuery.isLoading) return <LoadingState label="Carregando contratos..." />;
  if (contractsQuery.isError) return <SetupErrorState />;

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h3 className="font-medium">Contratos gerados</h3>
          <p className="text-sm text-muted-foreground">
            {filteredContracts.length} de {contracts.length} contratos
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
          <Select
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as ContractStatus | "all")}
          >
            <SelectTrigger aria-label="Filtrar por status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              {contractStatusOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <ContractsTable contracts={filteredContracts} />
    </Card>
  );
}

type TemplateEditorState = { mode: "create" | "edit"; template: ContractTemplate | null };

function TemplatesTab() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [editor, setEditor] = useState<TemplateEditorState | null>(null);
  const [templateToDelete, setTemplateToDelete] = useState<ContractTemplate | null>(null);

  const templatesQuery = useQuery({
    queryKey: ["contract-templates"],
    queryFn: listContractTemplates,
  });
  const templates = templatesQuery.data ?? EMPTY_TEMPLATES;

  async function invalidateTemplates() {
    await queryClient.invalidateQueries({ queryKey: ["contract-templates"] });
  }

  const saveMutation = useMutation({
    mutationFn: async ({ id, input }: { id: string | null; input: ContractTemplateInput }) => {
      if (id) return updateContractTemplate(id, input);
      await createContractTemplate(user!.id, input, templates.length === 0);
    },
    onSuccess: async () => {
      await invalidateTemplates();
      setEditor(null);
      toast.success("Modelo salvo.");
    },
    onError: () => toast.error("Nao foi possivel salvar o modelo."),
  });

  const createDefaultMutation = useMutation({
    mutationFn: () =>
      createContractTemplate(user!.id, DEFAULT_CONTRACT_TEMPLATE, templates.length === 0),
    onSuccess: async () => {
      await invalidateTemplates();
      toast.success("Modelo padrao criado.");
    },
    onError: () => toast.error("Nao foi possivel criar o modelo."),
  });

  const duplicateMutation = useMutation({
    mutationFn: (template: ContractTemplate) =>
      createContractTemplate(user!.id, {
        name: `Copia de ${template.name}`,
        title: template.title,
        body: template.body,
      }),
    onSuccess: async () => {
      await invalidateTemplates();
      toast.success("Modelo duplicado.");
    },
    onError: () => toast.error("Nao foi possivel duplicar o modelo."),
  });

  const defaultMutation = useMutation({
    mutationFn: setDefaultContractTemplate,
    onSuccess: async () => {
      await invalidateTemplates();
      toast.success("Modelo padrao atualizado.");
    },
    onError: () => toast.error("Nao foi possivel definir o modelo padrao."),
  });

  const activeMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      setContractTemplateActive(id, active),
    onSuccess: async (_data, { active }) => {
      await invalidateTemplates();
      toast.success(active ? "Modelo reativado." : "Modelo arquivado.");
    },
    onError: () => toast.error("Nao foi possivel alterar o modelo."),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteContractTemplate,
    onSuccess: async () => {
      await invalidateTemplates();
      setTemplateToDelete(null);
      toast.success("Modelo excluido.");
    },
    onError: () => toast.error("Nao foi possivel excluir o modelo."),
  });

  if (templatesQuery.isLoading) return <LoadingState label="Carregando modelos..." />;
  if (templatesQuery.isError) return <SetupErrorState />;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Escreva o texto uma vez com os campos automaticos. Contratos ja gerados nao mudam quando
          um modelo e editado.
        </p>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            onClick={() => createDefaultMutation.mutate()}
            disabled={createDefaultMutation.isPending}
          >
            {createDefaultMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FilePlus2 className="h-4 w-4" />
            )}
            Usar modelo padrao
          </Button>
          <Button onClick={() => setEditor({ mode: "create", template: null })}>
            <Plus className="h-4 w-4" />
            Novo modelo
          </Button>
        </div>
      </div>

      {templates.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhum modelo ainda. Comece pelo modelo padrao de aulas particulares e ajuste o texto
            como quiser.
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((template) => (
          <Card key={template.id} className={template.active ? undefined : "opacity-70"}>
            <CardContent className="space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{template.name}</p>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{template.title}</p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="shrink-0">
                      <MoreHorizontal className="h-4 w-4" />
                      <span className="sr-only">Acoes do modelo</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setEditor({ mode: "edit", template })}>
                      <Pencil className="h-4 w-4" />
                      Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => duplicateMutation.mutate(template)}>
                      <Copy className="h-4 w-4" />
                      Duplicar
                    </DropdownMenuItem>
                    {!template.is_default && (
                      <DropdownMenuItem onSelect={() => defaultMutation.mutate(template.id)}>
                        <Star className="h-4 w-4" />
                        Definir como padrao
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onSelect={() =>
                        activeMutation.mutate({ id: template.id, active: !template.active })
                      }
                    >
                      {template.active ? "Arquivar" : "Reativar"}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => setTemplateToDelete(template)}
                      className="text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                      Excluir
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {template.is_default && <Badge>Padrao</Badge>}
                {!template.active && <Badge variant="outline">Arquivado</Badge>}
                <span className="text-xs text-muted-foreground">
                  Atualizado em{" "}
                  {new Intl.DateTimeFormat("pt-BR").format(new Date(template.updated_at))}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={editor !== null} onOpenChange={(open) => !open && setEditor(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>{editor?.mode === "edit" ? "Editar modelo" : "Novo modelo"}</DialogTitle>
            <DialogDescription>
              Use os campos automaticos para o sistema preencher os dados de cada aluno.
            </DialogDescription>
          </DialogHeader>
          {editor && (
            <TemplateForm
              template={editor.template}
              submitting={saveMutation.isPending}
              onSubmit={(input) => saveMutation.mutate({ id: editor.template?.id ?? null, input })}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={templateToDelete !== null}
        onOpenChange={(open) => !open && !deleteMutation.isPending && setTemplateToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir o modelo {templateToDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Os contratos ja gerados com este modelo continuam salvos e inalterados. Se quiser
              apenas esconder o modelo, use Arquivar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (templateToDelete) deleteMutation.mutate(templateToDelete.id);
              }}
            >
              {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function TemplateForm({
  template,
  submitting,
  onSubmit,
}: {
  template: ContractTemplate | null;
  submitting: boolean;
  onSubmit: (input: ContractTemplateInput) => void;
}) {
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [body, setBody] = useState(template?.body ?? "");

  function insertPlaceholder(token: string) {
    const textarea = bodyRef.current;
    const start = textarea?.selectionStart ?? body.length;
    const end = textarea?.selectionEnd ?? body.length;
    const nextBody = body.slice(0, start) + token + body.slice(end);

    setBody(nextBody);
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    onSubmit({
      name: String(form.get("name") ?? "").trim(),
      title: String(form.get("title") ?? "").trim(),
      body,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome do modelo" htmlFor="template_name">
          <Input
            id="template_name"
            name="name"
            defaultValue={template?.name ?? ""}
            placeholder="Ex.: Aulas individuais"
            required
          />
        </Field>
        <Field label="Titulo impresso no contrato" htmlFor="template_title">
          <Input
            id="template_title"
            name="title"
            defaultValue={template?.title ?? ""}
            placeholder="CONTRATO DE PRESTACAO DE SERVICOS"
            required
          />
        </Field>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
        <Field label="Texto do contrato" htmlFor="template_body">
          <Textarea
            id="template_body"
            ref={bodyRef}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={22}
            className="font-mono text-xs leading-relaxed"
            required
          />
        </Field>

        <div className="space-y-4 text-sm">
          <div className="space-y-1 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Como formatar</p>
            <p>
              <code># Titulo</code> cria um titulo de secao.
            </p>
            <p>
              <code>* Item</code> cria um item de lista.
            </p>
            <p>Linha em branco separa paragrafos.</p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium">Blocos do layout</p>
            <div className="flex flex-wrap gap-1.5">
              <PlaceholderChip onClick={() => insertPlaceholder(PARTIES_BLOCK)}>
                Dados das partes
              </PlaceholderChip>
              <PlaceholderChip onClick={() => insertPlaceholder(SIGNATURES_BLOCK)}>
                Assinaturas
              </PlaceholderChip>
            </div>
          </div>

          {contractPlaceholderGroups.map(({ group, items }) => (
            <div key={group} className="space-y-2">
              <p className="text-xs font-medium">{group}</p>
              <div className="flex flex-wrap gap-1.5">
                {items.map((item) => (
                  <PlaceholderChip
                    key={item.key}
                    onClick={() => insertPlaceholder(`{{${item.key}}}`)}
                  >
                    {item.label}
                  </PlaceholderChip>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <DialogFooter>
        <Button type="submit" disabled={submitting || !body.trim()}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Salvar modelo
        </Button>
      </DialogFooter>
    </form>
  );
}

function PlaceholderChip({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-md border border-border bg-background px-2 py-1 text-xs hover:bg-muted"
    >
      {children}
    </button>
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

function LoadingState({ label }: { label: string }) {
  return (
    <div className="grid min-h-[200px] place-items-center text-sm text-muted-foreground">
      <span className="inline-flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        {label}
      </span>
    </div>
  );
}

function SetupErrorState() {
  return (
    <Card>
      <CardContent className="py-8 text-sm text-destructive">
        Nao foi possivel carregar os dados. Verifique se o script database/contracts_migration.sql
        foi executado no Supabase.
      </CardContent>
    </Card>
  );
}

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
