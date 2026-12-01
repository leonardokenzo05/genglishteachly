import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";

import { GenGlishLogo } from "@/components/layout/GenGlishLogo";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import { acceptStudentInvite, getStudentInviteInfo, type InviteInfo } from "@/lib/student-portal";

export const Route = createFileRoute("/convite/$token")({
  head: () => ({ meta: [{ title: "Convite - Area do aluno - GenGlish" }] }),
  component: InvitePage,
});

const inviteStatusMessages: Record<Exclude<InviteInfo["status"], "valid">, string> = {
  expired: "Este convite expirou. Peca um novo link ao seu professor.",
  accepted: "Este convite ja foi usado. Se a conta e sua, e so entrar normalmente.",
  revoked: "Este convite foi cancelado. Peca um novo link ao seu professor.",
};

function InvitePage() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const { user, loading, profileReady, role } = useAuth();

  const inviteQuery = useQuery({
    queryKey: ["student-invite", token],
    queryFn: () => getStudentInviteInfo(token),
    retry: false,
  });

  // Conta vinculada (por exemplo, voltando do link de confirmacao do email):
  // vai direto para a area do aluno.
  useEffect(() => {
    if (user && profileReady && role === "student") {
      void navigate({ to: "/aluno", replace: true });
    }
  }, [navigate, profileReady, role, user]);

  const invite = inviteQuery.data;
  const sessionPending = loading || (user && !profileReady);

  let content;
  if (inviteQuery.isLoading || sessionPending || (user && role === "student")) {
    content = (
      <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando convite...
      </div>
    );
  } else if (inviteQuery.isError || !invite) {
    content = <InviteProblem message="Convite nao encontrado. Confira se o link esta completo." />;
  } else if (user && role === "teacher") {
    content = <TeacherLoggedIn />;
  } else if (invite.status !== "valid") {
    content = <InviteProblem message={inviteStatusMessages[invite.status]} />;
  } else if (user) {
    content = <AcceptWithCurrentAccount token={token} />;
  } else {
    content = <InviteSignUp token={token} />;
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-3">
          <GenGlishLogo className="h-10 w-10 text-primary" />
          <span className="text-xl font-semibold text-foreground">GenGlish</span>
        </div>
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Area do aluno</CardTitle>
            {invite && (
              <CardDescription>
                {invite.student_first_name ? `${invite.student_first_name}, voce` : "Voce"} foi
                convidado(a) por <strong>{invite.teacher_name}</strong> para acompanhar suas aulas,
                faturas e materiais.
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>{content}</CardContent>
        </Card>
      </div>
    </div>
  );
}

function InviteProblem({ message }: { message: string }) {
  return (
    <div className="space-y-4">
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Nao foi possivel usar este convite</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
      <Button variant="outline" className="w-full" asChild>
        <Link to="/auth">Ir para o login</Link>
      </Button>
    </div>
  );
}

function TeacherLoggedIn() {
  const { signOut } = useAuth();

  return (
    <div className="space-y-4 text-sm text-muted-foreground">
      <p>
        Voce esta logado com uma conta de professor. Para ativar a area do aluno, saia e crie a
        conta do aluno com outro email.
      </p>
      <Button variant="outline" className="w-full" onClick={() => void signOut()}>
        Sair da conta de professor
      </Button>
    </div>
  );
}

function AcceptWithCurrentAccount({ token }: { token: string }) {
  // linkError nao aparece aqui: ele se refere ao convite usado no cadastro, nao
  // necessariamente a este link novo.
  const { user, refreshRole, signOut } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  async function handleAccept() {
    setSubmitting(true);
    try {
      await acceptStudentInvite(token);
      await refreshRole();
      toast.success("Acesso ativado!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Nao foi possivel ativar o convite.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 text-sm">
      <p className="text-muted-foreground">
        Voce esta logado como <strong className="text-foreground">{user?.email}</strong>. Quer
        ativar a area do aluno com esta conta?
      </p>
      <Button className="w-full" onClick={handleAccept} disabled={submitting}>
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        Ativar acesso
      </Button>
      <Button variant="ghost" className="w-full" onClick={() => void signOut()}>
        Usar outra conta
      </Button>
    </div>
  );
}

function InviteSignUp({ token }: { token: string }) {
  const { signIn, signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);

  async function handleSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const result = await signUp({
        name: name.trim(),
        email: email.trim(),
        password,
        inviteToken: token,
      });
      if (result.needsEmailConfirmation) {
        setConfirmationSentTo(email.trim());
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Nao foi possivel criar a conta.");
    } finally {
      setSubmitting(false);
    }
  }

  // Login com conta ja existente: depois de entrar, a pagina mostra o botao
  // "Ativar acesso" (AcceptWithCurrentAccount).
  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Nao foi possivel entrar.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmationSentTo) {
    return (
      <div className="space-y-3 text-center text-sm text-muted-foreground">
        <MailCheck className="mx-auto h-10 w-10 text-primary" />
        <p className="text-base font-medium text-foreground">Confira seu email</p>
        <p>
          Enviamos um link de confirmacao para <strong>{confirmationSentTo}</strong>. Clique nele
          para ativar sua conta; voce volta para ca e entra direto na area do aluno.
        </p>
        <p>Nao achou? Olhe tambem a caixa de spam.</p>
      </div>
    );
  }

  return (
    <Tabs defaultValue="sign-up">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="sign-up">Criar conta</TabsTrigger>
        <TabsTrigger value="sign-in">Ja tenho conta</TabsTrigger>
      </TabsList>

      <TabsContent value="sign-up">
        <form className="space-y-4 pt-2" onSubmit={handleSignUp}>
          <div className="space-y-2">
            <Label htmlFor="invite-name">Seu nome</Label>
            <Input
              id="invite-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              autoComplete="name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-password">Senha</Label>
            <Input
              id="invite-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Criar conta
          </Button>
        </form>
      </TabsContent>

      <TabsContent value="sign-in">
        <form className="space-y-4 pt-2" onSubmit={handleSignIn}>
          <div className="space-y-2">
            <Label htmlFor="invite-login-email">Email</Label>
            <Input
              id="invite-login-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-login-password">Senha</Label>
            <Input
              id="invite-login-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              autoComplete="current-password"
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Entrar
          </Button>
        </form>
      </TabsContent>
    </Tabs>
  );
}
