import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { GenGlishLogo } from "@/components/layout/GenGlishLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Nova senha - GenGlish" }] }),
  component: ResetPasswordPage,
});

// Pagina aberta pelo link de recuperacao enviado por email. O cliente do Supabase
// le o token da URL e cria uma sessao temporaria de recuperacao; com ela o
// professor pode definir uma nova senha via updateUser.
function ResetPasswordPage() {
  const navigate = useNavigate();
  const { user, loading, updatePassword } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    // Link expirado ou ja usado: o Supabase devolve o erro na URL (hash ou query).
    const params = new URLSearchParams(
      window.location.hash.replace(/^#/, "") || window.location.search,
    );
    if (params.get("error") || params.get("error_code")) {
      setLinkError(
        params.get("error_code") === "otp_expired"
          ? "Este link expirou ou já foi usado."
          : "Este link de recuperação não é válido.",
      );
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (password !== confirmPassword) {
      toast.error("As senhas não coincidem.");
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(password);
      toast.success("Senha atualizada.");
      void navigate({ to: "/" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel alterar a senha.";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  const invalidLink = linkError || (!loading && !user);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex items-center gap-3">
          <GenGlishLogo className="h-10 w-10 text-primary" />
          <div>
            <p className="text-lg font-semibold leading-none">GenGlish</p>
            <p className="mt-1 text-sm text-muted-foreground">Teacher Suite</p>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Criar nova senha</h1>
          <p className="text-sm text-muted-foreground">
            Escolha uma nova senha para acessar sua conta.
          </p>
        </div>

        {loading && !linkError ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Validando link...
          </div>
        ) : invalidLink ? (
          <div className="space-y-6">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Não foi possível validar o link</AlertTitle>
              <AlertDescription>
                {linkError ?? "Este link expirou ou não é válido."} Peça um novo link na tela de
                login, em "Esqueci minha senha".
              </AlertDescription>
            </Alert>
            <Button
              variant="outline"
              className="h-11 w-full"
              onClick={() => void navigate({ to: "/auth" })}
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar para o login
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {user?.email && (
              <p className="text-sm text-muted-foreground">
                Conta: <span className="font-medium text-foreground">{user.email}</span>
              </p>
            )}

            <div className="space-y-2">
              <Label htmlFor="new-password">Nova senha</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Mínimo de 6 caracteres"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  minLength={6}
                  required
                  autoFocus
                  className="h-11 pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground transition-colors hover:text-foreground"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmar nova senha</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="confirm-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Repita a nova senha"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  minLength={6}
                  required
                  className="h-11 pl-10"
                />
              </div>
            </div>

            <Button
              type="submit"
              className="h-11 w-full text-base shadow-md shadow-primary/20"
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              Salvar nova senha
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
