import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ExternalLink, Info, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { getTeacherProfile } from "@/lib/teachers";
import { buildPaymentReminderMessage, buildWhatsappUrl, hasWhatsappPhone } from "@/lib/whatsapp";

type ChargeStudent = {
  name: string;
  phone: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
};

type Recipient = "guardian" | "student";

// Botao "Cobrar" das faturas atrasadas: monta a mensagem e abre o WhatsApp do
// responsavel (quando cadastrado) ou do aluno. Nada e registrado no banco.
export function ChargeWhatsappDialog({
  student,
  billingPeriod,
  dueDate,
  balance,
}: {
  student: ChargeStudent;
  billingPeriod: string;
  dueDate: string;
  balance: number;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [recipient, setRecipient] = useState<Recipient>("student");
  const [message, setMessage] = useState("");

  const teacherQuery = useQuery({
    queryKey: ["teacher-profile", user?.id],
    queryFn: () => getTeacherProfile(user!.id),
    // Carregado antes do clique (mesma chave da tela de Configuracoes, em cache),
    // para a chave Pix ja estar disponivel quando a mensagem for montada.
    enabled: Boolean(user),
  });
  const pixKey = teacherQuery.data?.pix_key?.trim() || null;

  const guardianAvailable = hasWhatsappPhone(student.guardian_phone);
  const studentAvailable = hasWhatsappPhone(student.phone);
  const phone = recipient === "guardian" ? student.guardian_phone : student.phone;

  function buildMessage(target: Recipient, key: string | null) {
    const isGuardian = target === "guardian";
    return buildPaymentReminderMessage({
      recipientName: isGuardian ? student.guardian_name || "responsável" : student.name,
      studentName: student.name,
      isGuardian,
      billingPeriod,
      dueDate,
      balance,
      pixKey: key,
    });
  }

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const target: Recipient = guardianAvailable ? "guardian" : "student";
      setRecipient(target);
      setMessage(buildMessage(target, pixKey));
    }
    setOpen(nextOpen);
  }

  function handleRecipientChange(value: Recipient) {
    setRecipient(value);
    setMessage(buildMessage(value, pixKey));
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <MessageCircle className="h-4 w-4" />
          Cobrar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cobrar pelo WhatsApp</DialogTitle>
          <DialogDescription>
            Revise a mensagem e abra o WhatsApp. O envio é feito por você, dentro do WhatsApp.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {guardianAvailable && studentAvailable ? (
            <div className="space-y-2">
              <Label htmlFor="charge-recipient">Enviar para</Label>
              <Select
                value={recipient}
                onValueChange={(value) => handleRecipientChange(value as Recipient)}
              >
                <SelectTrigger id="charge-recipient">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="guardian">
                    Responsável{student.guardian_name ? ` (${student.guardian_name})` : ""}
                  </SelectItem>
                  <SelectItem value="student">Aluno ({student.name})</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Enviar para:{" "}
              <span className="font-medium text-foreground">
                {recipient === "guardian"
                  ? `Responsável${student.guardian_name ? ` (${student.guardian_name})` : ""}`
                  : student.name}
              </span>
              {phone ? ` · ${phone}` : ""}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="charge-message">Mensagem</Label>
            <Textarea
              id="charge-message"
              rows={9}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>

          {!teacherQuery.isLoading && !pixKey && (
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Cadastre sua chave Pix em{" "}
                <Link to="/settings" className="font-medium text-primary hover:underline">
                  Configurações
                </Link>{" "}
                para ela entrar automaticamente na mensagem.
              </span>
            </p>
          )}

          {!hasWhatsappPhone(phone) && (
            <p className="text-sm text-destructive">
              Este aluno não tem um telefone válido cadastrado. Edite o cadastro para cobrar pelo
              WhatsApp.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          {hasWhatsappPhone(phone) ? (
            <Button asChild disabled={!message.trim()}>
              <a
                href={buildWhatsappUrl(phone, message.trim())}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
              >
                <ExternalLink className="h-4 w-4" />
                Abrir WhatsApp
              </a>
            </Button>
          ) : (
            <Button disabled>
              <ExternalLink className="h-4 w-4" />
              Abrir WhatsApp
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
