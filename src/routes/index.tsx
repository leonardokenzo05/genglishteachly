import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { dashboardStats, lessons, payments, students, getStudent, getRevenueByMonth } from "@/lib/mock-data";
import { formatBRL, formatTime, initials } from "@/lib/format";
import { Users, DollarSign, TrendingUp, AlertCircle, RefreshCw, Plus, CalendarClock } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip as RTooltip, CartesianGrid } from "recharts";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const stats = dashboardStats();
  const now = new Date();
  const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now); endOfDay.setHours(23, 59, 59, 999);
  const endOfWeek = new Date(now); endOfWeek.setDate(endOfWeek.getDate() + 7);

  const todayLessons = lessons
    .filter((l) => new Date(l.date) >= startOfDay && new Date(l.date) <= endOfDay)
    .sort((a, b) => a.date.localeCompare(b.date));
  const weekLessons = lessons
    .filter((l) => new Date(l.date) >= now && new Date(l.date) <= endOfWeek)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6);
  const recentPayments = payments.filter((p) => p.status === "Pago").slice(0, 5);
  const revenueData = getRevenueByMonth();

  const cards = [
    { label: "Alunos ativos", value: stats.activeStudents, icon: Users, hint: `${students.length} totais` },
    { label: "Receita do mês", value: formatBRL(stats.monthRevenue), icon: DollarSign, hint: "Confirmada" },
    { label: "Receita prevista", value: formatBRL(stats.forecastRevenue), icon: TrendingUp, hint: "Mensal recorrente" },
    { label: "Pagamentos pendentes", value: stats.pendingPayments, icon: AlertCircle, hint: "A receber" },
    { label: "Reposições pendentes", value: stats.pendingMakeups, icon: RefreshCw, hint: "A agendar" },
  ];

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Olá, Rafael 👋"
        description="Aqui está o resumo do seu dia."
        actions={
          <>
            <Button variant="outline" asChild><Link to="/schedule"><CalendarClock className="h-4 w-4" />Ver agenda</Link></Button>
            <Button asChild><Link to="/students"><Plus className="h-4 w-4" />Novo aluno</Link></Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label} className="border-border/70">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{c.label}</CardTitle>
              <c.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight">{c.value}</div>
              <p className="mt-1 text-[11px] text-muted-foreground">{c.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Receita — últimos 6 meses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueData}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.55 0.18 250)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="oklch(0.55 0.18 250)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} tickFormatter={(v) => `R$${Math.round(v / 1000)}k`} />
                  <RTooltip formatter={(v: number) => formatBRL(v)} />
                  <Area type="monotone" dataKey="receita" stroke="oklch(0.55 0.18 250)" strokeWidth={2} fill="url(#rev)" />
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
            {todayLessons.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma aula agendada.</p>
            )}
            {todayLessons.map((l) => {
              const s = getStudent(l.studentId)!;
              return (
                <div key={l.id} className="flex items-center gap-3 rounded-lg border border-border/70 p-3">
                  <Avatar className="h-9 w-9"><AvatarImage src={s.photo} /><AvatarFallback>{initials(s.name)}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.name}</p>
                    <p className="text-xs text-muted-foreground">{formatTime(l.date)} · {l.duration}min</p>
                  </div>
                  <Badge variant="secondary" className="shrink-0">{s.level}</Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Próximas na semana</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {weekLessons.map((l) => {
              const s = getStudent(l.studentId)!;
              return (
                <div key={l.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="w-12 shrink-0 text-center">
                    <div className="text-xs uppercase text-muted-foreground">{new Date(l.date).toLocaleDateString("pt-BR", { weekday: "short" })}</div>
                    <div className="text-lg font-semibold">{new Date(l.date).getDate()}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.name}</p>
                    <p className="text-xs text-muted-foreground">{formatTime(l.date)} · {s.objective}</p>
                  </div>
                  <Badge variant="outline" className="shrink-0">{l.duration}min</Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Últimos recebimentos</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {recentPayments.map((p) => {
              const s = getStudent(p.studentId)!;
              return (
                <div key={p.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <Avatar className="h-9 w-9"><AvatarImage src={s.photo} /><AvatarFallback>{initials(s.name)}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.name}</p>
                    <p className="text-xs text-muted-foreground">{p.reference} · {p.method}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold">{formatBRL(p.amount)}</p>
                    <p className="text-[11px] text-muted-foreground">{new Date(p.date).toLocaleDateString("pt-BR")}</p>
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
