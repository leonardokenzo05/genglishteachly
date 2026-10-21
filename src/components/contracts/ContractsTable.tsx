import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, MoreHorizontal, Trash2 } from "lucide-react";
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
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  contractStatusLabels,
  deleteContract,
  formatShortDate,
  generateContractPdf,
  getContractNumber,
  updateContractStatus,
  type Contract,
  type ContractStatus,
} from "@/lib/contracts";
import { cn } from "@/lib/utils";

// Contracts move forward only: a signed contract can end, and ended or canceled
// contracts are final. Drafts are the only ones that can be deleted.
const statusTransitions: Record<ContractStatus, ContractStatus[]> = {
  draft: ["sent", "signed", "canceled"],
  sent: ["signed", "canceled"],
  signed: ["ended"],
  ended: [],
  canceled: [],
};

const transitionLabels: Record<ContractStatus, string> = {
  draft: "Voltar para rascunho",
  sent: "Marcar como enviado",
  signed: "Marcar como assinado",
  ended: "Encerrar contrato",
  canceled: "Cancelar contrato",
};

const statusBadgeClasses: Record<ContractStatus, string> = {
  draft: "border-border bg-muted text-muted-foreground",
  sent: "border-transparent bg-sky-500/10 text-sky-700",
  signed: "border-transparent bg-emerald-500/10 text-emerald-700",
  ended: "border-transparent bg-slate-500/10 text-slate-600",
  canceled: "border-transparent bg-red-500/10 text-red-700",
};

type PendingConfirmation =
  | { kind: "status"; contract: Contract; status: ContractStatus }
  | { kind: "delete"; contract: Contract };

export function ContractStatusBadge({ status }: { status: ContractStatus }) {
  return (
    <Badge variant="outline" className={statusBadgeClasses[status]}>
      {contractStatusLabels[status]}
    </Badge>
  );
}

export function ContractsTable({
  contracts,
  showStudent = true,
  emptyMessage = "Nenhum contrato encontrado.",
}: {
  contracts: Contract[];
  showStudent?: boolean;
  emptyMessage?: string;
}) {
  const queryClient = useQueryClient();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ContractStatus }) =>
      updateContractStatus(id, status),
    onSuccess: async (_data, { status }) => {
      await queryClient.invalidateQueries({ queryKey: ["contracts"] });
      setConfirmation(null);
      toast.success(`Contrato marcado como ${contractStatusLabels[status].toLowerCase()}.`);
    },
    onError: () => toast.error("Nao foi possivel alterar o status do contrato."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteContract(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["contracts"] });
      setConfirmation(null);
      toast.success("Rascunho excluido.");
    },
    onError: () => toast.error("Nao foi possivel excluir o rascunho."),
  });

  async function handleDownload(contract: Contract) {
    try {
      setDownloadingId(contract.id);
      await generateContractPdf(contract, contract.students?.name ?? contract.fields.aluno_nome);
    } catch (error) {
      console.error(error);
      toast.error("Nao foi possivel gerar o PDF.");
    } finally {
      setDownloadingId(null);
    }
  }

  function handleStatusChange(contract: Contract, status: ContractStatus) {
    if (status === "ended" || status === "canceled") {
      setConfirmation({ kind: "status", contract, status });
      return;
    }
    statusMutation.mutate({ id: contract.id, status });
  }

  const columnCount = showStudent ? 6 : 5;
  const confirming = statusMutation.isPending || deleteMutation.isPending;

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Numero</TableHead>
            {showStudent && <TableHead>Aluno</TableHead>}
            <TableHead>Modelo</TableHead>
            <TableHead>Data</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Acoes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {contracts.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={columnCount}
                className="h-24 text-center text-sm text-muted-foreground"
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          )}
          {contracts.map((contract) => {
            const transitions = statusTransitions[contract.status];
            const statusDate = getStatusDate(contract);

            return (
              <TableRow key={contract.id}>
                <TableCell className="font-mono text-xs">{getContractNumber(contract)}</TableCell>
                {showStudent && (
                  <TableCell>
                    {contract.students ? (
                      <Link
                        to="/students/$id"
                        params={{ id: contract.students.id }}
                        className="font-medium"
                      >
                        {contract.students.name}
                      </Link>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        {contract.fields.aluno_nome}
                      </span>
                    )}
                  </TableCell>
                )}
                <TableCell className="max-w-[220px] truncate text-sm">
                  {contract.template_name}
                </TableCell>
                <TableCell className="text-sm">{formatShortDate(contract.contract_date)}</TableCell>
                <TableCell>
                  <div className="flex flex-col items-start gap-1">
                    <ContractStatusBadge status={contract.status} />
                    {statusDate && (
                      <span className="text-[11px] text-muted-foreground">{statusDate}</span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDownload(contract)}
                      disabled={downloadingId === contract.id}
                      title="Baixar PDF"
                    >
                      {downloadingId === contract.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                      <span className="sr-only">Baixar PDF</span>
                    </Button>
                    {(transitions.length > 0 || contract.status === "draft") && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" disabled={statusMutation.isPending}>
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Mais acoes</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Status</DropdownMenuLabel>
                          {transitions.map((status) => (
                            <DropdownMenuItem
                              key={status}
                              onSelect={() => handleStatusChange(contract, status)}
                              className={cn(status === "canceled" && "text-destructive")}
                            >
                              {transitionLabels[status]}
                            </DropdownMenuItem>
                          ))}
                          {contract.status === "draft" && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onSelect={() => setConfirmation({ kind: "delete", contract })}
                                className="text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                                Excluir rascunho
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <AlertDialog
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open && !confirming) setConfirmation(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{getConfirmationTitle(confirmation)}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmation?.kind === "delete"
                ? "O rascunho sera removido definitivamente."
                : "Esta acao e definitiva: o contrato nao podera mais mudar de status."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={confirming}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={confirming}
              onClick={(event) => {
                event.preventDefault();
                if (!confirmation) return;
                if (confirmation.kind === "delete") deleteMutation.mutate(confirmation.contract.id);
                else
                  statusMutation.mutate({
                    id: confirmation.contract.id,
                    status: confirmation.status,
                  });
              }}
            >
              {confirming && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function getConfirmationTitle(confirmation: PendingConfirmation | null) {
  if (!confirmation) return "";
  const number = getContractNumber(confirmation.contract);
  if (confirmation.kind === "delete") return `Excluir o rascunho ${number}?`;
  return confirmation.status === "ended"
    ? `Encerrar o contrato ${number}?`
    : `Cancelar o contrato ${number}?`;
}

function getStatusDate(contract: Contract) {
  const entries: [string | null, string][] = [
    [contract.canceled_at, "Cancelado em"],
    [contract.ended_at, "Encerrado em"],
    [contract.signed_at, "Assinado em"],
    [contract.sent_at, "Enviado em"],
  ];
  const match = entries.find(([date]) => date);
  if (!match || !match[0]) return null;

  return `${match[1]} ${new Intl.DateTimeFormat("pt-BR").format(new Date(match[0]))}`;
}
