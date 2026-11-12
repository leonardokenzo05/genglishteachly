import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  Send,
  Sparkles,
  User,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { GenGlishLogo } from "@/components/layout/GenGlishLogo";
import { PublicFooter } from "@/components/layout/LegalPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Entrar - GenGlish" }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading, signIn, signUp, requestPasswordReset } = useAuth();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      void navigate({ to: "/" });
    }
  }, [loading, navigate, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isSupabaseConfigured) {
      toast.error("Configure o Supabase antes de entrar.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "sign-in") {
        await signIn(email, password);
        toast.success("Login realizado.");
        void navigate({ to: "/" });
      } else {
        await signUp({ name, email, password });
        toast.success("Conta criada. Verifique seu email se o Supabase exigir confirmacao.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel autenticar.";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isSupabaseConfigured) {
      toast.error("Configure o Supabase antes de continuar.");
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(email.trim());
      setResetSent(true);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Nao foi possivel enviar o email de recuperacao.";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  function openForgotPassword() {
    setResetSent(false);
    setForgotPassword(true);
  }

  function closeForgotPassword() {
    setResetSent(false);
    setForgotPassword(false);
    setMode("sign-in");
  }

  const isSignIn = mode === "sign-in";

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="relative hidden overflow-hidden bg-[linear-gradient(135deg,oklch(0.5_0.19_255),oklch(0.32_0.15_268))] p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[oklch(0.72_0.15_220)] opacity-40 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-20 h-[28rem] w-[28rem] rounded-full bg-[oklch(0.6_0.2_300)] opacity-30 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <GenGlishLogo
            className="h-11 w-11 text-white drop-shadow-lg"
            letterColor="oklch(0.45 0.19 258)"
          />
          <div>
            <p className="text-lg font-semibold leading-none">GenGlish</p>
            <p className="mt-1 text-sm text-white/70">Teacher Suite</p>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-lg space-y-10">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              Feito para professores de inglês
            </span>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
              Suas aulas, alunos e finanças em um só lugar.
            </h1>
            <p className="max-w-md text-base text-white/75">
              Organize a agenda, acompanhe pagamentos e compartilhe materiais sem planilhas
              espalhadas.
            </p>
          </div>

          <div className="relative h-56">
            <PreviewCard className="left-0 top-0 w-[22rem] -rotate-2">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-lg bg-[oklch(0.92_0.05_250)] text-[oklch(0.45_0.19_258)]">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Próxima aula · 14:00</p>
                  <p className="truncate text-sm font-semibold text-slate-900">
                    Conversation B2 — Rafaela Oliveira
                  </p>
                </div>
              </div>
            </PreviewCard>

            <PreviewCard className="right-0 top-14 w-64 rotate-2">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-lg bg-[oklch(0.93_0.06_160)] text-[oklch(0.5_0.13_160)]">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500">Pagamento recebido</p>
                  <p className="text-sm font-semibold text-slate-900">R$ 320,00</p>
                </div>
                <CheckCircle2 className="ml-auto h-5 w-5 text-[oklch(0.6_0.15_160)]" />
              </div>
            </PreviewCard>

            <PreviewCard className="bottom-0 left-10 w-72 -rotate-1">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-lg bg-[oklch(0.94_0.05_70)] text-[oklch(0.6_0.14_60)]">
                  <Users className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-slate-500">Alunos ativos</p>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full w-3/4 rounded-full bg-[oklch(0.7_0.15_60)]" />
                  </div>
                </div>
                <p className="text-sm font-semibold text-slate-900">24</p>
              </div>
            </PreviewCard>
          </div>
        </div>

        <div className="relative flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/70">
          <span className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4" /> Agenda
          </span>
          <span className="flex items-center gap-2">
            <Wallet className="h-4 w-4" /> Financeiro
          </span>
          <span className="flex items-center gap-2">
            <BookOpen className="h-4 w-4" /> Materiais
          </span>
          <span className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" /> Relatórios
          </span>
        </div>
      </section>

      <main className="relative flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm space-y-8">
          <div className="flex items-center gap-3 lg:hidden">
            <GenGlishLogo className="h-10 w-10 text-primary" />
            <div>
              <p className="text-lg font-semibold leading-none">GenGlish</p>
              <p className="mt-1 text-sm text-muted-foreground">Teacher Suite</p>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-3xl font-semibold tracking-tight">
              {forgotPassword
                ? "Recuperar senha"
                : isSignIn
                  ? "Bem-vindo de volta"
                  : "Crie sua conta"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {forgotPassword
                ? "Informe o email da sua conta e enviaremos um link para criar uma nova senha."
                : isSignIn
                  ? "Entre com seu email e senha para continuar."
                  : "Leva menos de um minuto para começar."}
            </p>
          </div>

          {!isSupabaseConfigured && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Supabase nao configurado</AlertTitle>
              <AlertDescription>
                Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no `.env` para testar login
                real.
              </AlertDescription>
            </Alert>
          )}

          {forgotPassword ? (
            resetSent ? (
              <div className="space-y-6">
                <Alert>
                  <MailCheck className="h-4 w-4" />
                  <AlertTitle>Verifique seu email</AlertTitle>
                  <AlertDescription>
                    Se existir uma conta com {email.trim()}, você vai receber um link para criar uma
                    nova senha. Confira também a caixa de spam.
                  </AlertDescription>
                </Alert>
                <Button variant="outline" className="h-11 w-full" onClick={closeForgotPassword}>
                  <ArrowLeft className="h-4 w-4" />
                  Voltar para o login
                </Button>
              </div>
            ) : (
              <form onSubmit={handleResetRequest} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="reset-email">Email</Label>
                  <IconInput
                    icon={Mail}
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    placeholder="voce@exemplo.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <Button
                  type="submit"
                  className="h-11 w-full text-base shadow-md shadow-primary/20"
                  disabled={submitting || !isSupabaseConfigured}
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Enviar link de recuperação
                </Button>
                <button
                  type="button"
                  onClick={closeForgotPassword}
                  className="mx-auto flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Voltar para o login
                </button>
              </form>
            )
          ) : (
            <>
              <Tabs value={mode} onValueChange={(value) => setMode(value as typeof mode)}>
                <TabsList className="grid h-11 w-full grid-cols-2">
                  <TabsTrigger value="sign-in">Entrar</TabsTrigger>
                  <TabsTrigger value="sign-up">Criar conta</TabsTrigger>
                </TabsList>

                <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                  <TabsContent value="sign-up" className="m-0">
                    <div className="space-y-2">
                      <Label htmlFor="name">Nome</Label>
                      <IconInput
                        icon={User}
                        id="name"
                        autoComplete="name"
                        placeholder="Seu nome completo"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        required={mode === "sign-up"}
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="sign-in" className="m-0" />

                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <IconInput
                      icon={Mail}
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="voce@exemplo.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Senha</Label>
                      {isSignIn && (
                        <button
                          type="button"
                          onClick={openForgotPassword}
                          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                        >
                          Esqueci minha senha
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <IconInput
                        icon={Lock}
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete={isSignIn ? "current-password" : "new-password"}
                        placeholder={isSignIn ? "Sua senha" : "Mínimo de 6 caracteres"}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        minLength={6}
                        required
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground transition-colors hover:text-foreground"
                        aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="h-11 w-full text-base shadow-md shadow-primary/20"
                    disabled={submitting || loading || !isSupabaseConfigured}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : isSignIn ? (
                      <LogIn className="h-4 w-4" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )}
                    {isSignIn ? "Entrar" : "Criar conta"}
                  </Button>
                </form>
              </Tabs>

              <p className="text-center text-sm text-muted-foreground">
                {isSignIn ? "Ainda não tem conta? " : "Já tem uma conta? "}
                <button
                  type="button"
                  onClick={() => setMode(isSignIn ? "sign-up" : "sign-in")}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  {isSignIn ? "Criar conta" : "Entrar"}
                </button>
              </p>
              {!isSignIn && (
                <p className="text-center text-xs text-muted-foreground">
                  Ao criar a conta, você concorda com os{" "}
                  <Link
                    to="/termos"
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Termos de Uso
                  </Link>{" "}
                  e a{" "}
                  <Link
                    to="/privacidade"
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Política de Privacidade
                  </Link>
                  .
                </p>
              )}
              <PublicFooter className="mt-2" />
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function PreviewCard({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "absolute rounded-2xl border border-white/40 bg-white/95 p-4 shadow-2xl shadow-black/25 backdrop-blur",
        className,
      )}
    >
      {children}
    </div>
  );
}

function IconInput({
  icon: Icon,
  className,
  ...props
}: ComponentProps<typeof Input> & { icon: LucideIcon }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input className={cn("h-11 pl-10", className)} {...props} />
    </div>
  );
}
