import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CalendarPlus,
  ChevronRight,
  DollarSign,
  Loader2,
  Plus,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ScheduleMakeupDialog } from "@/components/makeups/ScheduleMakeupDialog";
import { getDashboardData, type DashboardData, type DashboardMakeup } from "@/lib/dashboard";
import { formatBRL, formatDate, formatTime, initials } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { paymentMethodLabels } from "@/lib/students";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const { user } = useAuth();
  const dashboardQuery = useQuery({
    queryKey: ["dashboard", user?.id],
    queryFn: () => getDashboardData(user!.id),
    enabled: Boolean(user),
  });

  if (dashboardQuery.isLoading) {
    return (
      <div className="grid min-h-[320px] place-items-center p-6 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando dashboard...
        </span>
      </div>
    );
  }

  if (dashboardQuery.isError) {
    return (
      <div className="space-y-6 p-6">
        <PageHeader title="Dashboard" description="Nao foi possivel carregar seus dados." />
        <Card>
          <CardContent className="py-8 text-sm text-destructive">
            Verifique a conexao com o Supabase e as permissoes RLS.
          </CardContent>
        </Card>
      </div>
    );
  }

  return <DashboardContent data={dashboardQuery.data!} />;
}

function DashboardContent({ data }: { data: DashboardData }) {
  const [makeupsOpen, setMakeupsOpen] = useState(false);
  const [makeupToSchedule, setMakeupToSchedule] = useState<DashboardMakeup | null>(null);
  const unscheduledMakeups = data.pendingMakeups.filter((makeup) => !makeup.scheduled_date).length;

  const cards: {
    label: string;
    value: string | number;
    icon: typeof Users;
    hint: string;
    onClick?: () => void;
  }[] = [
    {
      label: "Alunos ativos",
      value: data.stats.activeStudents,
      icon: Users,
      hint: `${data.stats.totalStudents} totais`,
    },
    {
      label: "Receita do mes",
      value: formatBRL(data.stats.monthRevenue),
      icon: DollarSign,
      hint: "Pagamentos registrados",
    },
    {
      label: "Receita prevista",
      value: formatBRL(data.stats.forecastRevenue),
      icon: TrendingUp,
      hint: "Planos ativos",
    },
    {
      label: "Faturas abertas",
      value: data.stats.pendingInvoices,
      icon: AlertCircle,
      hint: "Pendentes ou parciais",
    },
    {
      label: "Reposicoes pendentes",
      value: data.stats.pendingMakeups,
      icon: RefreshCw,
      hint:
        data.stats.pendingMakeups === 0
          ? "Nenhuma pendente"
          : unscheduledMakeups > 0
            ? `${unscheduledMakeups} sem data - ver lista`
            : "Todas com data - ver lista",
      onClick: data.stats.pendingMakeups > 0 ? () => setMakeupsOpen(true) : undefined,
    },
  ];

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title={`Ola, ${data.teacherName}`}
        description=""
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/schedule">
                <CalendarClock className="h-4 w-4" />
                Ver agenda
              </Link>
            </Button>
            <Button asChild>
              <Link to="/students">
                <Plus className="h-4 w-4" />
                Novo aluno
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => {
          const content = (
            <Card
              className={
                card.onClick
                  ? "h-full border-amber-500/40 bg-amber-500/5 transition-colors hover:border-amber-500/70 hover:bg-amber-500/10"
                  : "h-full border-border/70"
              }
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {card.label}
                </CardTitle>
                <card.icon
                  className={
                    card.onClick ? "h-4 w-4 text-amber-500" : "h-4 w-4 text-muted-foreground"
                  }
                />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold tracking-tight">{card.value}</div>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                  {card.hint}
                  {card.onClick && <ChevronRight className="h-3 w-3" />}
                </p>
              </CardContent>
            </Card>
          );

          return card.onClick ? (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {content}
            </button>
          ) : (
            <div key={card.label}>{content}</div>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Receita - ultimos 6 meses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.revenueData}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.55 0.18 250)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="oklch(0.55 0.18 250)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="oklch(0.92 0.008 255)"
                    vertical={false}
                  />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    tickFormatter={(value) => `R$${Math.round(Number(value) / 1000)}k`}
                  />
                  <RTooltip formatter={(value: number) => formatBRL(value)} />
                  <Area
                    type="monotone"
                    dataKey="receita"
                    stroke="oklch(0.55 0.18 250)"
                    strokeWidth={2}
                    fill="url(#rev)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Aulas de hoje</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.todayLessons.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma aula agendada.</p>
            )}
            {data.todayLessons.map((lesson) => (
              <LessonRow key={lesson.id} lesson={lesson} />
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Proximas na semana</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {data.weekLessons.length === 0 && (
              <p className="py-3 text-sm text-muted-foreground">Nenhuma aula agendada.</p>
            )}
            {data.weekLessons.map((lesson) => (
              <LessonRow key={lesson.id} lesson={lesson} showDate />
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ultimos recebimentos</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {data.recentPayments.length === 0 && (
              <p className="py-3 text-sm text-muted-foreground">Nenhum pagamento registrado.</p>
            )}
            {data.recentPayments.map((payment) => {
              const student = payment.invoices?.students;

              return (
                <div key={payment.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={student?.photo_display_url ?? undefined} />
                    <AvatarFallback>{initials(student?.name ?? "Aluno")}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{student?.name ?? "Aluno"}</p>
                    <p className="text-xs text-muted-foreground">
                      {payment.invoices?.billing_period ?? "Fatura"} -{" "}
                      {paymentMethodLabels[payment.payment_method]}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold">{formatBRL(Number(payment.amount))}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(payment.payment_date).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Sheet open={makeupsOpen} onOpenChange={setMakeupsOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Reposicoes pendentes</SheetTitle>
            <SheetDescription>
              Aulas perdidas que ainda precisam ser repostas, das mais antigas para as mais
              recentes.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-3">
            {data.pendingMakeups.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma reposicao pendente.</p>
            )}
            {data.pendingMakeups.map((makeup) => (
              <PendingMakeupRow
                key={makeup.id}
                makeup={makeup}
                onSchedule={() => setMakeupToSchedule(makeup)}
                onOpenStudent={() => setMakeupsOpen(false)}
              />
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <ScheduleMakeupDialog makeup={makeupToSchedule} onClose={() => setMakeupToSchedule(null)} />
    </div>
  );
}

function PendingMakeupRow({
  makeup,
  onSchedule,
  onOpenStudent,
}: {
  makeup: DashboardMakeup;
  onSchedule: () => void;
  onOpenStudent: () => void;
}) {
  const student = makeup.students;
  const daysPending = Math.max(
    0,
    Math.floor((Date.now() - new Date(makeup.original_date).getTime()) / (24 * 60 * 60 * 1000)),
  );

  return (
    <div className="flex items-center gap-3 rounded-lg border border-border/70 p-3">
      <Avatar className="h-9 w-9">
        <AvatarImage src={student?.photo_display_url ?? undefined} />
        <AvatarFallback>{initials(student?.name ?? "Aluno")}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <Link
          to="/students/$id"
          params={{ id: makeup.student_id }}
          onClick={onOpenStudent}
          className="block truncate text-sm font-medium hover:underline"
        >
          {student?.name ?? "Aluno"}
        </Link>
        <p className="text-xs text-muted-foreground">
          Aula de {formatDate(makeup.original_date)}
          {daysPending > 0 && ` - ha ${daysPending} dia${daysPending === 1 ? "" : "s"}`}
        </p>
        {makeup.scheduled_date && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            Agendada para {formatDate(makeup.scheduled_date)} - {formatTime(makeup.scheduled_date)}
          </p>
        )}
      </div>
      <Button variant="outline" size="sm" className="shrink-0" onClick={onSchedule}>
        <CalendarPlus className="h-4 w-4" />
        {makeup.scheduled_date ? "Reagendar" : "Agendar"}
      </Button>
    </div>
  );
}

function LessonRow({
  lesson,
  showDate = false,
}: {
  lesson: DashboardData["todayLessons"][number];
  showDate?: boolean;
}) {
  const student = lesson.students;
  const date = new Date(lesson.start_time);

  if (showDate) {
    return (
      <div className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
        <div className="w-12 shrink-0 text-center">
          <div className="text-xs uppercase text-muted-foreground">
            {date.toLocaleDateString("pt-BR", { weekday: "short" })}
          </div>
          <div className="text-lg font-semibold">{date.getDate()}</div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{student?.name ?? "Aluno"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {formatTime(lesson.start_time)} - {student?.objective ?? "Sem objetivo cadastrado"}
          </p>
        </div>
        <Badge variant="outline" className="shrink-0">
          {lesson.duration_minutes}min
        </Badge>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-lg border border-border/70 p-3">
      <Avatar className="h-9 w-9">
        <AvatarImage src={student?.photo_display_url ?? undefined} />
        <AvatarFallback>{initials(student?.name ?? "Aluno")}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{student?.name ?? "Aluno"}</p>
        <p className="text-xs text-muted-foreground">
          {formatTime(lesson.start_time)} - {lesson.duration_minutes}min
        </p>
      </div>
      {student?.level && (
        <Badge variant="secondary" className="shrink-0">
          {student.level}
        </Badge>
      )}
    </div>
  );
}
