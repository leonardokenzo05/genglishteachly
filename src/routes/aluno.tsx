import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, CalendarDays, Home, LogOut, Moon, Sun, Wallet } from "lucide-react";

import { GenGlishLogo } from "@/components/layout/GenGlishLogo";
import { usePortalProfile } from "@/components/student/portal-shared";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/aluno")({
  head: () => ({ meta: [{ title: "Area do aluno - GenGlish" }] }),
  component: StudentLayout,
});

const nav = [
  { title: "Inicio", url: "/aluno", icon: Home, exact: true },
  { title: "Aulas", url: "/aluno/aulas", icon: CalendarDays, exact: false },
  { title: "Financeiro", url: "/aluno/financeiro", icon: Wallet, exact: false },
  { title: "Materiais", url: "/aluno/materiais", icon: BookOpen, exact: false },
] as const;

function StudentLayout() {
  const { signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profileQuery = usePortalProfile();
  const profile = profileQuery.data;

  async function handleSignOut() {
    await signOut();
    queryClient.removeQueries({ queryKey: ["portal"] });
    void navigate({ to: "/auth" });
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center gap-3 px-4">
          <GenGlishLogo className="h-8 w-8 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">
              {profile?.student_name ?? "Area do aluno"}
            </p>
            {profile && (
              <p className="truncate text-xs text-muted-foreground">
                Professor(a) {profile.teacher_name}
              </p>
            )}
          </div>
          <nav className="hidden items-center gap-1 md:flex">
            {nav.map((item) => (
              <Link
                key={item.url}
                to={item.url}
                activeOptions={{ exact: item.exact }}
                className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground font-medium" }}
              >
                {item.title}
              </Link>
            ))}
          </nav>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={isDark ? "Ativar modo claro" : "Ativar modo escuro"}
            title={isDark ? "Ativar modo claro" : "Ativar modo escuro"}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => void handleSignOut()}
            aria-label="Sair"
            title="Sair"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* pb-20 deixa espaco para a barra de navegacao fixa no celular. */}
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 pb-24 md:pb-10">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-border bg-background/95 backdrop-blur md:hidden">
        {nav.map((item) => (
          <Link
            key={item.url}
            to={item.url}
            activeOptions={{ exact: item.exact }}
            className="flex flex-col items-center gap-1 py-2 text-[11px] text-muted-foreground"
            activeProps={{ className: cn("text-primary font-medium") }}
          >
            <item.icon className="h-5 w-5" />
            {item.title}
          </Link>
        ))}
      </nav>
    </div>
  );
}
