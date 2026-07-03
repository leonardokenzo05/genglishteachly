import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Calendar, Video, HardDrive, MessageCircle, Mail } from "lucide-react";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Configurações — GenGlish" }] }),
  component: Settings,
});

const integrations = [
  { name: "Google Calendar", desc: "Sincronize sua agenda com o Google", icon: Calendar },
  { name: "Google Meet", desc: "Crie links de reunião automaticamente", icon: Video },
  { name: "Google Drive", desc: "Armazene materiais no Drive", icon: HardDrive },
  { name: "WhatsApp", desc: "Envie lembretes de aula por WhatsApp", icon: MessageCircle },
  { name: "Email", desc: "Notificações e recibos por email", icon: Mail },
];

function Settings() {
  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Configurações" description="Preferências, perfil e integrações" />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Perfil do professor</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16"><AvatarImage src="https://i.pravatar.cc/150?img=57" /><AvatarFallback>PR</AvatarFallback></Avatar>
              <Button variant="outline">Alterar foto</Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome" defaultValue="Rafael Almeida" />
              <Field label="Email" defaultValue="rafael@genglish.io" />
              <Field label="Telefone" defaultValue="(11) 99123-4567" />
              <Field label="Fuso horário" defaultValue="America/Sao_Paulo (GMT-3)" />
              <Field label="Moeda" defaultValue="BRL — Real brasileiro" />
              <Field label="Idioma da interface" defaultValue="Português" />
            </div>
            <Button>Salvar alterações</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Aparência</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Modo escuro</p>
                <p className="text-xs text-muted-foreground">Em breve</p>
              </div>
              <Switch disabled />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Notificações</p>
                <p className="text-xs text-muted-foreground">Lembretes de aulas</p>
              </div>
              <Switch defaultChecked />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Integrações</CardTitle>
          <CardDescription>Conecte suas ferramentas favoritas</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {integrations.map((i) => (
            <div key={i.name} className="flex items-center gap-3 rounded-lg border border-border p-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-muted">
                <i.icon className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">{i.name}</p>
                  <Badge variant="outline" className="text-[10px]">Em breve</Badge>
                </div>
                <p className="truncate text-xs text-muted-foreground">{i.desc}</p>
              </div>
              <Button variant="outline" size="sm" disabled>Conectar</Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, defaultValue }: { label: string; defaultValue: string }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input defaultValue={defaultValue} />
    </div>
  );
}