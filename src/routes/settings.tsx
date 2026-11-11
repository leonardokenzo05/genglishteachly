import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarCheck,
  Link2Off,
  Loader2,
  Moon,
  Save,
  Upload,
  UserCog,
} from "lucide-react";
import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/auth";
import { initials } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import {
  completeGoogleConnection,
  connectGoogleCalendar,
  disconnectGoogleCalendar,
  getGoogleConnectionStatus,
  type GoogleConnectionStatus,
} from "@/lib/google";
import {
  getTeacherProfile,
  updateTeacherProfile,
  type TeacherProfile,
  type TeacherProfileUpdate,
} from "@/lib/teachers";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Configuracoes - GenGlish" }] }),
  component: Settings,
});

const timezoneOptions = [
  { value: "America/Sao_Paulo", label: "America/Sao_Paulo (GMT-3)" },
  { value: "America/Manaus", label: "America/Manaus (GMT-4)" },
  { value: "America/Fortaleza", label: "America/Fortaleza (GMT-3)" },
  { value: "America/New_York", label: "America/New_York" },
  { value: "Europe/London", label: "Europe/London" },
];

const currencyOptions = [
  { value: "BRL", label: "BRL - Real brasileiro" },
  { value: "USD", label: "USD - Dolar americano" },
  { value: "EUR", label: "EUR - Euro" },
];

function Settings() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ["teacher-profile", user?.id],
    queryFn: () => getTeacherProfile(user!.id),
    enabled: Boolean(user),
  });

  const googleStatusQuery = useQuery({
    queryKey: ["google-connection-status", user?.id],
    queryFn: getGoogleConnectionStatus,
    enabled: Boolean(user),
  });

  const googleCallbackHandled = useRef(false);

  useEffect(() => {
    if (!user || googleCallbackHandled.current) return;

    const params = new URLSearchParams(window.location.search);
    const code = params.get("google_code");
    const state = params.get("google_state");
    const denied = params.get("google_error");
    if (!denied && !(code && state)) return;

    googleCallbackHandled.current = true;
    // Remove the one-time OAuth code from the address bar and browser history.
    window.history.replaceState(null, "", window.location.pathname);

    if (denied || !code || !state) {
      toast.error("Google nao foi conectado.");
      return;
    }

    completeGoogleConnection(code, state)
      .then(() => toast.success("Google conectado."))
      .catch((error) =>
        toast.error(
          error instanceof Error ? error.message : "Nao foi possivel conectar com Google.",
        ),
      )
      .finally(() => {
        void queryClient.invalidateQueries({ queryKey: ["google-connection-status", user.id] });
      });
  }, [queryClient, user]);

  const updateMutation = useMutation({
    mutationFn: (input: TeacherProfileUpdate) => updateTeacherProfile(user!.id, input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["teacher-profile", user?.id] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      toast.success("Perfil atualizado.");
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : "Nao foi possivel salvar o perfil.";
      toast.error(message);
    },
  });

  const connectGoogleMutation = useMutation({
    mutationFn: connectGoogleCalendar,
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel conectar com Google.";
      toast.error(message);
    },
  });

  const disconnectGoogleMutation = useMutation({
    mutationFn: disconnectGoogleCalendar,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["google-connection-status", user?.id] });
      toast.success("Google desconectado.");
    },
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel desconectar o Google.";
      toast.error(message);
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    updateMutation.mutate({
      name: getRequiredString(form, "name"),
      phone: getOptionalString(form, "phone"),
      cpf_cnpj: getOptionalString(form, "cpf_cnpj"),
      pix_key: getOptionalString(form, "pix_key"),
      timezone: getRequiredString(form, "timezone"),
      currency: getRequiredString(form, "currency"),
      language: "pt-BR",
      avatar_file: getOptionalFile(form, "avatar_file"),
    });
  }

  if (profileQuery.isLoading) {
    return (
      <div className="grid min-h-[320px] place-items-center p-6 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando configuracoes...
        </span>
      </div>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div className="space-y-6 p-6">
        <PageHeader title="Configuracoes" description="Nao foi possivel carregar seu perfil." />
        <Card>
          <CardContent className="flex items-center gap-2 py-8 text-sm text-destructive">
            <AlertCircle className="h-4 w-4" />
            Verifique a conexao com o Supabase e as permissoes RLS.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <SettingsForm
      profile={profileQuery.data}
      googleStatus={googleStatusQuery.data}
      googleStatusLoading={googleStatusQuery.isLoading}
      googleBusy={connectGoogleMutation.isPending || disconnectGoogleMutation.isPending}
      onSubmit={handleSubmit}
      onConnectGoogle={() => connectGoogleMutation.mutate()}
      onDisconnectGoogle={() => disconnectGoogleMutation.mutate()}
      saving={updateMutation.isPending}
    />
  );
}

function SettingsForm({
  profile,
  googleStatus,
  googleStatusLoading,
  googleBusy,
  onSubmit,
  onConnectGoogle,
  onDisconnectGoogle,
  saving,
}: {
  profile: TeacherProfile;
  googleStatus: GoogleConnectionStatus | undefined;
  googleStatusLoading: boolean;
  googleBusy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onConnectGoogle: () => void;
  onDisconnectGoogle: () => void;
  saving: boolean;
}) {
  const avatarPreview = profile.avatar_display_url ?? undefined;
  const { isDark, setTheme } = useTheme();

  return (
    <form className="space-y-6 p-6" onSubmit={onSubmit}>
      <PageHeader
        title="Configuracoes"
        description="Perfil do professor e preferencias principais"
        actions={
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar alteracoes
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCog className="h-4 w-4" />
            Perfil do professor
          </CardTitle>
          <CardDescription>
            Dados usados nas areas internas, recibos e identificacao da conta.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar className="h-20 w-20">
              <AvatarImage src={avatarPreview} />
              <AvatarFallback>{initials(profile.name) || "PR"}</AvatarFallback>
            </Avatar>
            <Field className="w-full max-w-xl" label="Foto do professor" htmlFor="avatar_file">
              <Input
                id="avatar_file"
                name="avatar_file"
                type="file"
                accept="image/*"
                className="cursor-pointer"
              />
            </Field>
            <Upload className="hidden h-4 w-4 text-muted-foreground sm:block" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome" htmlFor="name">
              <Input
                id="name"
                name="name"
                defaultValue={profile.name}
                autoComplete="name"
                required
              />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input id="email" value={profile.email} readOnly className="bg-muted/60" />
            </Field>
            <Field label="Telefone" htmlFor="phone">
              <Input
                id="phone"
                name="phone"
                defaultValue={profile.phone ?? ""}
                autoComplete="tel"
                placeholder="(11) 99999-9999"
              />
            </Field>
            <Field label="CPF/CNPJ" htmlFor="cpf_cnpj">
              <Input
                id="cpf_cnpj"
                name="cpf_cnpj"
                defaultValue={profile.cpf_cnpj ?? ""}
                placeholder="Usado nos contratos"
              />
            </Field>
            <Field label="Chave Pix" htmlFor="pix_key">
              <Input
                id="pix_key"
                name="pix_key"
                defaultValue={profile.pix_key ?? ""}
                placeholder="Enviada nas cobrancas por WhatsApp"
              />
            </Field>
            <Field label="Fuso horario" htmlFor="timezone">
              <Select name="timezone" defaultValue={profile.timezone || "America/Sao_Paulo"}>
                <SelectTrigger id="timezone">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {timezoneOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Moeda" htmlFor="currency">
              <Select name="currency" defaultValue={profile.currency || "BRL"}>
                <SelectTrigger id="currency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {currencyOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Idioma da interface" htmlFor="language">
              <Input id="language" value="Portugues" readOnly className="bg-muted/60" />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Moon className="h-4 w-4" />
            Aparencia
          </CardTitle>
          <CardDescription>Preferencia visual salva neste navegador.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="dark-mode">Modo escuro</Label>
              <p className="text-sm text-muted-foreground">
                Use cores escuras em todas as telas do sistema.
              </p>
            </div>
            <Switch
              id="dark-mode"
              checked={isDark}
              onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarCheck className="h-4 w-4" />
            Google Calendar e Meet
          </CardTitle>
          <CardDescription>
            Cria eventos no Google Calendar e gera links do Meet para novas aulas.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 text-sm">
            {googleStatusLoading ? (
              <p className="inline-flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Verificando conexao...
              </p>
            ) : googleStatus?.connected ? (
              <>
                <p className="font-medium">Conectado</p>
                <p className="text-muted-foreground">
                  {googleStatus.email ?? "Conta Google autorizada"}
                </p>
              </>
            ) : (
              <>
                <p className="font-medium">Nao conectado</p>
                <p className="text-muted-foreground">
                  Conecte uma conta Google para automatizar Calendar e Meet.
                </p>
              </>
            )}
          </div>

          {googleStatus?.connected ? (
            <Button
              type="button"
              variant="outline"
              disabled={googleBusy}
              onClick={onDisconnectGoogle}
            >
              {googleBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Link2Off className="h-4 w-4" />
              )}
              Desconectar
            </Button>
          ) : (
            <Button type="button" disabled={googleBusy} onClick={onConnectGoogle}>
              {googleBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CalendarCheck className="h-4 w-4" />
              )}
              Conectar Google
            </Button>
          )}
        </CardContent>
      </Card>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={["space-y-1.5", className].filter(Boolean).join(" ")}>
      <Label className="text-xs" htmlFor={htmlFor}>
        {label}
      </Label>
      {children}
    </div>
  );
}

function getRequiredString(form: FormData, field: string) {
  return String(form.get(field) ?? "").trim();
}

function getOptionalString(form: FormData, field: string) {
  const value = getRequiredString(form, field);
  return value || null;
}

function getOptionalFile(form: FormData, field: string) {
  const value = form.get(field);
  return value instanceof File && value.size > 0 ? value : null;
}
