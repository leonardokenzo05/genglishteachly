import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

import { GenGlishLogo } from "@/components/layout/GenGlishLogo";

// Email publico de contato usado nas paginas legais (/privacidade e /termos) e em /sobre.
export const CONTACT_EMAIL = "leonardomatsu05@gmail.com";

/** Layout das paginas publicas de texto (politica de privacidade, termos de uso). */
export function LegalPage({
  title,
  lastUpdated,
  children,
}: {
  title: string;
  lastUpdated: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-10 flex items-center justify-between gap-4">
          <Link to="/sobre" className="flex items-center gap-3">
            <GenGlishLogo className="h-9 w-9 text-primary" />
            <p className="text-lg font-semibold leading-none">GenGlish</p>
          </Link>
          <Link
            to="/auth"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Link>
        </div>

        <header className="mb-10 space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <p className="text-sm text-muted-foreground">Última atualização: {lastUpdated}</p>
        </header>

        <div className="space-y-10 text-[15px] leading-relaxed text-foreground/90">{children}</div>

        <PublicFooter className="mt-14" />
      </div>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function ContactEmailLink() {
  return (
    <a
      href={`mailto:${CONTACT_EMAIL}`}
      className="font-medium text-primary underline-offset-4 hover:underline"
    >
      {CONTACT_EMAIL}
    </a>
  );
}

/** Links para as paginas publicas (sobre, ajuda, termos, privacidade). */
export function PublicFooter({ className = "" }: { className?: string }) {
  const linkClass = "hover:text-foreground hover:underline underline-offset-4";
  return (
    <footer
      className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-border pt-6 text-xs text-muted-foreground ${className}`}
    >
      <span>© {new Date().getFullYear()} GenGlish</span>
      <Link to="/sobre" className={linkClass}>
        Sobre
      </Link>
      <Link to="/ajuda" className={linkClass}>
        Dúvidas frequentes
      </Link>
      <Link to="/termos" className={linkClass}>
        Termos de Uso
      </Link>
      <Link to="/privacidade" className={linkClass}>
        Política de Privacidade
      </Link>
    </footer>
  );
}
