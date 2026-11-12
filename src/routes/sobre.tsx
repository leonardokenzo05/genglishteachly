import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  FileSignature,
  LogIn,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { GenGlishLogo } from "@/components/layout/GenGlishLogo";
import { ContactEmailLink, PublicFooter } from "@/components/layout/LegalPage";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/sobre")({
  head: () => ({ meta: [{ title: "GenGlish — Suite para professores de inglês" }] }),
  component: AboutPage,
});

// Pagina inicial publica (fora do AuthGate, ver __root.tsx). E o link de "pagina inicial"
// cadastrado na tela de consentimento OAuth do Google (Google Auth Platform > Branding), por
// isso precisa explicar o que o app faz, inclusive o uso do Google Agenda, e linkar a
// politica de privacidade.

const features: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Users,
    title: "Alunos",
    text: "Cadastro completo de cada aluno, com nível, objetivos, responsável, valor da aula e histórico.",
  },
  {
    icon: CalendarDays,
    title: "Agenda e presença",
    text: "Aulas recorrentes ou avulsas, controle de presença, faltas e reposições em um calendário só.",
  },
  {
    icon: Wallet,
    title: "Financeiro",
    text: "Mensalidades, vencimentos e pagamentos recebidos, com lembrete de cobrança pelo WhatsApp.",
  },
  {
    icon: FileSignature,
    title: "Contratos e recibos",
    text: "Gere contratos e recibos a partir de modelos, prontos para enviar ao aluno.",
  },
  {
    icon: BookOpen,
    title: "Materiais",
    text: "Organize os arquivos e anotações das suas aulas em pastas privadas.",
  },
  {
    icon: BarChart3,
    title: "Relatórios",
    text: "Acompanhe a evolução da receita e o status das aulas ao longo do tempo.",
  },
];

function AboutPage() {
  return (
    <div className="min-h-screen bg-background">
      <section className="relative overflow-hidden bg-[linear-gradient(135deg,oklch(0.5_0.19_255),oklch(0.32_0.15_268))] text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[oklch(0.72_0.15_220)] opacity-40 blur-3xl"
        />

        <div className="relative mx-auto w-full max-w-5xl px-4 pb-16 pt-8 sm:px-6 sm:pb-24">
          <nav className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <GenGlishLogo
                className="h-10 w-10 text-white drop-shadow-lg"
                letterColor="oklch(0.45 0.19 258)"
              />
              <div>
                <p className="text-lg font-semibold leading-none">GenGlish</p>
                <p className="mt-1 text-xs text-white/70">Teacher Suite</p>
              </div>
            </div>
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-md border border-white/30 bg-white/10 px-3 py-1.5 text-sm font-medium backdrop-blur transition-colors hover:bg-white/20"
            >
              <LogIn className="h-4 w-4" />
              Entrar
            </Link>
          </nav>

          <div className="mt-14 max-w-2xl space-y-5 sm:mt-20">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              Feito para professores de inglês
            </span>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Suas aulas, alunos e finanças em um só lugar.
            </h1>
            <p className="max-w-xl text-base text-white/80 sm:text-lg">
              O GenGlish é uma plataforma para professores particulares de inglês organizarem a
              agenda, acompanharem pagamentos e guardarem materiais, sem planilhas espalhadas.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/auth"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "bg-white text-[oklch(0.4_0.19_258)] hover:bg-white/90",
                )}
              >
                Criar conta ou entrar
              </Link>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
        <section className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Tudo o que o professor precisa no dia a dia
            </h2>
            <p className="text-muted-foreground">
              Cada professor tem a sua conta e só enxerga os próprios alunos e dados.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-xl border border-border bg-card p-5">
                <div className="mb-3 grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="hidden h-11 w-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary sm:grid">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="space-y-3">
              <h2 className="text-xl font-semibold tracking-tight">
                Integração com o Google Agenda (opcional)
              </h2>
              <p className="text-[15px] leading-relaxed text-foreground/90">
                Se quiser, o professor pode conectar a própria conta Google em Configurações. Com a
                permissão dele, o GenGlish cria, atualiza e remove na agenda os eventos das aulas
                agendadas na plataforma, com link do Google Meet e o aluno como convidado. O
                GenGlish só mexe nos eventos das aulas que ele mesmo criou, não vende nem usa esses
                dados para publicidade, e a integração pode ser desconectada a qualquer momento.
              </p>
              <p className="text-sm text-muted-foreground">
                Saiba mais na{" "}
                <Link
                  to="/privacidade"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Política de Privacidade
                </Link>{" "}
                e nos{" "}
                <Link
                  to="/termos"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Termos de Uso
                </Link>
                .
              </p>
            </div>
          </div>
        </section>

        <p className="mt-12 text-center text-sm text-muted-foreground">
          Dúvidas? Veja as{" "}
          <Link to="/ajuda" className="font-medium text-primary underline-offset-4 hover:underline">
            perguntas frequentes
          </Link>{" "}
          ou fale com a gente: <ContactEmailLink />
        </p>

        <PublicFooter className="mt-10" />
      </main>
    </div>
  );
}
