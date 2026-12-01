import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  Navigate,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { ThemeProvider } from "@/lib/theme-provider";
import { Button } from "@/components/ui/button";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "GenGlish — Suite para professores de inglês" },
      {
        name: "description",
        content:
          "Gerencie alunos, agenda, pagamentos e materiais em um só lugar. Menos planilhas, mais aulas.",
      },
      { name: "author", content: "GenGlish" },
      // Prova de propriedade do dominio no Google Search Console (exigida pela verificacao do
      // app OAuth do Google). Nao remova: o Google recheca periodicamente.
      {
        name: "google-site-verification",
        content: "PQMRS2j9Xfnv8SZmNnfu9yGhfz0tlDe5CHocgY0BNFE",
      },
      { property: "og:title", content: "GenGlish — Suite para professores de inglês" },
      {
        property: "og:description",
        content:
          "Centralize alunos, agenda, financeiro e materiais em uma plataforma feita para professores particulares.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(() => { try { const stored = localStorage.getItem("genglish-theme"); const theme = stored === "dark" || stored === "light" ? stored : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); document.documentElement.classList.toggle("dark", theme === "dark"); document.documentElement.style.colorScheme = theme; } catch (_) {} })();`,
          }}
        />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <RootFrame />
          <Toaster />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

const PUBLIC_PATHS = new Set([
  "/auth",
  "/reset-password",
  "/sobre",
  "/privacidade",
  "/termos",
  "/ajuda",
]);

function RootFrame() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  // Paginas publicas: login, troca de senha aberta pelo link do email, pagina inicial publica
  // e paginas legais (links cadastrados na tela de consentimento OAuth do Google).
  // /convite/$token tambem e publica: o aluno abre o link antes de ter conta.
  if (PUBLIC_PATHS.has(pathname) || pathname.startsWith("/convite/")) {
    return <Outlet />;
  }

  // Area do aluno: layout proprio em src/routes/aluno.tsx.
  if (pathname === "/aluno" || pathname.startsWith("/aluno/")) {
    return (
      <AuthGate area="student">
        <Outlet />
      </AuthGate>
    );
  }

  return (
    <AuthGate area="teacher">
      <SidebarProvider>
        <div className="flex min-h-screen w-full bg-background">
          <AppSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/80 px-4 backdrop-blur">
              <SidebarTrigger />
              <div className="ml-auto text-xs text-muted-foreground">
                {new Date().toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                })}
              </div>
              <ThemeToggleButton />
            </header>
            <main className="flex-1 overflow-x-hidden">
              <Outlet />
            </main>
          </div>
        </div>
      </SidebarProvider>
    </AuthGate>
  );
}

function AuthGate({ area, children }: { area: "teacher" | "student"; children: ReactNode }) {
  const { loading, profileReady, role, user } = useAuth();

  if (loading || (user && !profileReady)) {
    return (
      <div className="grid min-h-screen place-items-center bg-background px-4 text-sm text-muted-foreground">
        {loading ? "Carregando sessao..." : "Preparando seu acesso..."}
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (role === "none") {
    return <PendingAccessScreen />;
  }

  // Cada papel so enxerga a propria area. A protecao de verdade esta no banco
  // (RLS e funcoes student_portal_*); isto so evita telas vazias ou com erro.
  if (area === "teacher" && role === "student") {
    return <Navigate to="/aluno" replace />;
  }

  if (area === "student" && role === "teacher") {
    return <Navigate to="/" replace />;
  }

  return children;
}

function PendingAccessScreen() {
  const { linkError, signOut, user } = useAuth();

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-md space-y-4 rounded-xl border border-border bg-card p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-foreground">Acesso ainda nao liberado</h1>
        <p className="text-sm text-muted-foreground">
          A conta {user?.email ? <strong>{user.email}</strong> : "atual"} ainda nao esta vinculada a
          um aluno.
        </p>
        {linkError && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {linkError}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          Peca ao seu professor um novo link de convite e abra o link com esta conta logada.
        </p>
        <Button variant="outline" onClick={() => void signOut()}>
          Sair
        </Button>
      </div>
    </div>
  );
}

function ThemeToggleButton() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      title={isDark ? "Ativar modo claro" : "Ativar modo escuro"}
      aria-label={isDark ? "Ativar modo claro" : "Ativar modo escuro"}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}
