import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getRevenueByMonth, lessons, students, makeupLessons } from "@/lib/mock-data";
import { formatBRL } from "@/lib/format";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, PieChart, Pie, Cell, Legend } from "recharts";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: "Relatórios — GenGlish" }] }),
  component: Reports,
});

function Reports() {
  const revenue = getRevenueByMonth();
  const completed = lessons.filter((l) => l.status === "Concluída").length;
  const absences = lessons.filter((l) => l.status === "Falta").length;
  const makeupsDone = makeupLessons.filter((m) => m.status === "Realizada").length;
  const hoursWorked = lessons.filter((l) => l.status === "Concluída").reduce((s, l) => s + l.duration / 60, 0);
  const active = students.filter((s) => s.active).length;
  const inactive = students.length - active;

  const statusDist = [
    { name: "Concluídas", value: lessons.filter((l) => l.status === "Concluída").length, color: "oklch(0.65 0.15 160)" },
    { name: "Agendadas", value: lessons.filter((l) => l.status === "Agendada").length, color: "oklch(0.55 0.18 250)" },
    { name: "Faltas", value: absences, color: "oklch(0.6 0.22 27)" },
    { name: "Canceladas", value: lessons.filter((l) => l.status === "Cancelada").length, color: "oklch(0.7 0.02 260)" },
    { name: "Reposições", value: lessons.filter((l) => l.status === "Reposição").length, color: "oklch(0.75 0.15 60)" },
  ];

  const cards = [
    { label: "Aulas concluídas", value: completed },
    { label: "Horas trabalhadas", value: `${Math.round(hoursWorked)}h` },
    { label: "Faltas", value: absences },
    { label: "Reposições feitas", value: makeupsDone },
    { label: "Alunos ativos", value: active },
    { label: "Alunos inativos", value: inactive },
  ];

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Relatórios" description="Métricas e desempenho ao longo do tempo" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-muted-foreground">{c.label}</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-semibold">{c.value}</div></CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Evolução da receita</CardTitle></CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={revenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} tickFormatter={(v) => `R$${Math.round(v / 1000)}k`} />
                  <RTooltip formatter={(v: number) => formatBRL(v)} />
                  <Line type="monotone" dataKey="receita" stroke="oklch(0.55 0.18 250)" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Status das aulas</CardTitle></CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusDist} dataKey="value" innerRadius={50} outerRadius={80} paddingAngle={2}>
                    {statusDist.map((s, i) => <Cell key={i} fill={s.color} />)}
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