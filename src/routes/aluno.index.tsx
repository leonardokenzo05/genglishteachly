import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Repeat, Video, Wallet } from "lucide-react";

import {
  PortalError,
  PortalLoading,
  PortalPageHeader,
  formatLongDate,
  isInvoiceDueByThisMonth,
  isInvoiceOpen,
  usePortalInvoices,
  usePortalLessons,
  usePortalMakeups,
  usePortalProfile,
} from "@/components/student/portal-shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBRL, formatTime } from "@/lib/format";
import { getPortalInvoiceBalance } from "@/lib/student-portal";

export const Route = createFileRoute("/aluno/")({
  head: () => ({ meta: [{ title: "Inicio - Area do aluno - GenGlish" }] }),
  component: StudentHome,
});

function StudentHome() {
  const profileQuery = usePortalProfile();
  const lessonsQuery = usePortalLessons();
  const invoicesQuery = usePortalInvoices();
  const makeupsQuery = usePortalMakeups();

  if (profileQuery.isLoading) return <PortalLoading />;
  if (profileQuery.isError || !profileQuery.data) return <PortalError />;

  const firstName = profileQuery.data.student_name.trim().split(/\s+/)[0];
  const now = Date.now();
  const nextLesson = (lessonsQuery.data ?? []).find(
    (lesson) =>
      (lesson.status === "scheduled" || lesson.status === "makeup") &&
      new Date(lesson.end_time).getTime() >= now,
  );
  const openInvoices = (invoicesQuery.data ?? []).filter(
    (invoice) => isInvoiceOpen(invoice) && isInvoiceDueByThisMonth(invoice),
  );
  const openTotal = openInvoices.reduce(
    (total, invoice) => total + getPortalInvoiceBalance(invoice),
    0,
  );
  const pendingMakeups = (makeupsQuery.data ?? []).filter((makeup) => makeup.status === "pending");

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title={`Ola, ${firstName}!`}
        description={
          profileQuery.data.student_active
            ? "Aqui voce acompanha suas aulas, pagamentos e materiais."
            : "Seu cadastro esta inativo no momento. Voce ainda pode consultar seu historico."
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4" />
              Proxima aula
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {lessonsQuery.isLoading ? (
              <PortalLoading />
            ) : lessonsQuery.isError ? (
              <PortalError />
            ) : nextLesson ? (
              <>
                <div>
                  <p className="text-lg font-semibold capitalize text-foreground">
                    {formatLongDate(nextLesson.start_time)}
                  </p>
                  <p className="text-muted-foreground">
                    {formatTime(nextLesson.start_time)} - {formatTime(nextLesson.end_time)}
                    {nextLesson.status === "makeup" && " · Reposicao"}
                  </p>
                </div>
                {nextLesson.meet_link && (
                  <Button asChild size="sm">
                    <a href={nextLesson.meet_link} target="_blank" rel="noreferrer">
                      <Video className="h-4 w-4" />
                      Entrar na aula
                    </a>
                  </Button>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">Nenhuma aula agendada.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="h-4 w-4" />
              Pagamentos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {invoicesQuery.isLoading ? (
              <PortalLoading />
            ) : invoicesQuery.isError ? (
              <PortalError />
            ) : openInvoices.length > 0 ? (
              <>
                <div>
                  <p className="text-lg font-semibold text-foreground">{formatBRL(openTotal)}</p>
                  <p className="text-muted-foreground">
                    {openInvoices.length === 1
                      ? "1 fatura em aberto"
                      : `${openInvoices.length} faturas em aberto`}
                  </p>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link to="/aluno/financeiro">
                    Ver faturas e Pix
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </>
            ) : (
              <p className="text-muted-foreground">Tudo em dia. Nenhuma fatura em aberto.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {pendingMakeups.length > 0 && (
        <Card>
          <CardContent className="flex items-center gap-3 py-4 text-sm">
            <Repeat className="h-4 w-4 shrink-0 text-primary" />
            <p className="flex-1">
              {pendingMakeups.length === 1
                ? "Voce tem 1 reposicao pendente."
                : `Voce tem ${pendingMakeups.length} reposicoes pendentes.`}{" "}
              Combine a nova data com seu professor.
            </p>
            <Button asChild size="sm" variant="ghost">
              <Link to="/aluno/aulas">Ver</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
