import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, Loader2, MessageCircle, UserCheck } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import {
  buildInviteMessage,
  buildInviteUrl,
  createStudentInvite,
  getLatestStudentInvite,
  revokeStudentInvite,
  revokeStudentPortalAccess,
  type StudentInvite,
} from "@/lib/student-portal";
import type { Student } from "@/lib/students";
import { getTeacherProfile } from "@/lib/teachers";
import { buildWhatsappUrl, hasWhatsappPhone } from "@/lib/whatsapp";

// Convite e status de acesso do aluno a area do aluno (/aluno).
export function StudentPortalAccessCard({ student }: { student: Student }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const inviteQueryKey = ["student-invite-latest", student.id];

  const teacherQuery = useQuery({
    queryKey: ["teacher-profile", user?.id],
    queryFn: () => getTeacherProfile(user!.id),
    enabled: Boolean(user),
  });
  const inviteQuery = useQuery({
    queryKey: inviteQueryKey,
    queryFn: () => getLatestStudentInvite(student.id),
    enabled: !student.auth_user_id,
  });

  const createMutation = useMutation({
    mutationFn: () => createStudentInvite(student.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inviteQueryKey }),
  });

  const cancelMutation = useMutation({
    mutationFn: (inviteId: string) => revokeStudentInvite(inviteId),
    onSuccess: async () => {
      toast.success("Convite cancelado.");
      await queryClient.invalidateQueries({ queryKey: inviteQueryKey });
    },
    onError: (error) => toast.error(getErrorMessage(error, "Nao foi possivel cancelar.")),
  });

  const revokeAccessMutation = useMutation({
    mutationFn: () => revokeStudentPortalAccess(student.id),
    onSuccess: async () => {
      toast.success("Acesso removido.");
      await queryClient.invalidateQueries({ queryKey: ["student-profile", student.id] });
    },
    onError: (error) => toast.error(getErrorMessage(error, "Nao foi possivel remover o acesso.")),
  });

  const pendingInvite =
    inviteQuery.data && new Date(inviteQuery.data.expires_at) > new Date()
      ? inviteQuery.data
      : null;
  const canWhatsapp = hasWhatsappPhone(student.phone);

  function buildMessage(invite: StudentInvite) {
    return buildInviteMessage({
      studentName: student.name,
      teacherName: teacherQuery.data?.name ?? null,
      url: buildInviteUrl(invite.token),
    });
  }

  async function copyLink(invite: StudentInvite) {
    try {
      await navigator.clipboard.writeText(buildInviteUrl(invite.token));
      toast.success("Link do convite copiado.");
    } catch {
      toast.error("Nao foi possivel copiar o link.");
    }
  }

  function sendWhatsapp(invite: StudentInvite) {
    window.open(buildWhatsappUrl(student.phone, buildMessage(invite)), "_blank", "noopener");
  }

  async function handleCreate(sendViaWhatsapp: boolean) {
    // Abre a aba antes do await para o navegador nao bloquear como popup.
    const tab = sendViaWhatsapp && canWhatsapp ? window.open("", "_blank") : null;
    try {
      const invite = await createMutation.mutateAsync();
      if (tab) {
        tab.opener = null;
        tab.location.href = buildWhatsappUrl(student.phone, buildMessage(invite));
      } else {
        await copyLink(invite);
      }
      toast.success("Convite criado. Ele vale por 7 dias.");
    } catch (error) {
      tab?.close();
      toast.error(getErrorMessage(error, "Nao foi possivel criar o convite."));
    }
  }

  return (
    <Card className="md:col-span-2">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" />
          Area do aluno
        </CardTitle>
        {student.auth_user_id ? (
          <Badge>Acesso ativo</Badge>
        ) : pendingInvite ? (
          <Badge variant="secondary">Convite enviado</Badge>
        ) : (
          <Badge variant="outline">Sem acesso</Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {student.auth_user_id ? (
          <>
            <p className="flex items-center gap-2 text-muted-foreground">
              <UserCheck className="h-4 w-4 text-primary" />
              {student.name} ja acessa a area do aluno com a propria conta.
            </p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" disabled={revokeAccessMutation.isPending}>
                  {revokeAccessMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Remover acesso
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remover o acesso de {student.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    A conta do aluno deixa de ver aulas, faturas e materiais. Nenhum dado e apagado.
                    Para liberar de novo, gere um novo convite.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={() => revokeAccessMutation.mutate()}>
                    Remover acesso
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        ) : inviteQuery.isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : pendingInvite ? (
          <>
            <p className="text-muted-foreground">
              Convite valido ate {new Date(pendingInvite.expires_at).toLocaleDateString("pt-BR")}. O
              aluno cria a conta pelo link e o acesso e liberado automaticamente.
            </p>
            <div className="flex flex-wrap gap-2">
              {canWhatsapp && (
                <Button size="sm" onClick={() => sendWhatsapp(pendingInvite)}>
                  <MessageCircle className="h-4 w-4" />
                  Reenviar no WhatsApp
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => void copyLink(pendingInvite)}>
                <Copy className="h-4 w-4" />
                Copiar link
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => cancelMutation.mutate(pendingInvite.id)}
                disabled={cancelMutation.isPending}
              >
                Cancelar convite
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-muted-foreground">
              Convide {student.name} para acompanhar aulas, faturas, recibos e materiais
              compartilhados. Suas observacoes e anotacoes internas continuam privadas.
            </p>
            <div className="flex flex-wrap gap-2">
              {canWhatsapp && (
                <Button
                  size="sm"
                  onClick={() => void handleCreate(true)}
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MessageCircle className="h-4 w-4" />
                  )}
                  Convidar pelo WhatsApp
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleCreate(false)}
                disabled={createMutation.isPending}
              >
                <Copy className="h-4 w-4" />
                Gerar e copiar link
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}
