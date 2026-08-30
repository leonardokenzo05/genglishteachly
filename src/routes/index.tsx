import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarClock,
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
import { getDashboardData, type DashboardData } from "@/lib/dashboard";
import { formatBRL, formatTime, initials } from "@/lib/format";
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
  const cards = [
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
      hint: "A agendar",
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
        {cards.map((card) => (
          <Card key={card.label} className="border-border/70">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {card.label}
              </CardTitle>
              <card.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight">{card.value}</div>
              <p className="mt-1 text-[11px] text-muted-foreground">{card.hint}</p>
            </CardContent>
          </Card>
        ))}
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
