import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { formatBRL } from "@/lib/format";
import { getReportsData, type ReportsData } from "@/lib/reports";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: "Relatorios - GenGlish" }] }),
  component: Reports,
});

function Reports() {
  const { user } = useAuth();
  const reportsQuery = useQuery({
    queryKey: ["reports", user?.id],
    queryFn: getReportsData,
    enabled: Boolean(user),
  });

  if (reportsQuery.isLoading) {
    return (
      <div className="grid min-h-[320px] place-items-center p-6 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando relatorios...
        </span>
      </div>
    );
  }

  if (reportsQuery.isError) {
    return (
      <div className="space-y-6 p-6">
        <PageHeader title="Relatorios" description="Nao foi possivel carregar seus dados." />
        <Card>
          <CardContent className="py-8 text-sm text-destructive">
            Verifique a conexao com o Supabase e as permissoes RLS.
          </CardContent>
        </Card>
      </div>
    );
  }

  return <ReportsContent data={reportsQuery.data!} />;
}

function ReportsContent({ data }: { data: ReportsData }) {
  const cards = [
    { label: "Aulas concluidas", value: data.stats.completedLessons },
    { label: "Horas trabalhadas", value: `${Math.round(data.stats.hoursWorked)}h` },
    { label: "Faltas", value: data.stats.absences },
    { label: "Reposicoes feitas", value: data.stats.completedMakeups },
    { label: "Alunos ativos", value: data.stats.activeStudents },
    { label: "Alunos inativos", value: data.stats.inactiveStudents },
  ];

  return (
    <div className="space-y-6 p-6">
      <PageHeader title="Relatorios" description="Metricas e desempenho ao longo do tempo" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {card.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold">{card.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Evolucao da receita</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.revenue}>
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
                  <Line
                    type="monotone"
                    dataKey="receita"
                    stroke="oklch(0.55 0.18 250)"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Status das aulas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.lessonStatusDistribution}
                    dataKey="value"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {data.lessonStatusDistribution.map((status) => (
                      <Cell key={status.name} fill={status.color} />
                    ))}
                  </Pie>
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
