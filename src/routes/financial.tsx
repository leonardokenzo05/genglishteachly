import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { payments, getStudent, getRevenueByMonth, dashboardStats } from "@/lib/mock-data";
import { formatBRL, formatDate } from "@/lib/format";
import { Plus, Download } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, Legend } from "recharts";

export const Route = createFileRoute("/financial")({
  head: () => ({ meta: [{ title: "Financeiro — GenGlish" }] }),
  component: Financial,
});

function Financial() {
  const stats = dashboardStats();
  const revenue = getRevenueByMonth();
  const totalYear = revenue.reduce((s, r) => s + r.receita, 0);

  const cards = [
    { label: "Receita do mês", value: formatBRL(stats.monthRevenue) },
    { label: "Receita prevista", value: formatBRL(stats.forecastRevenue) },
    { label: "Receita anual (6m)", value: formatBRL(totalYear) },
    { label: "Pendentes", value: `${stats.pendingPayments} pagamentos` },
  ];

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Financeiro"
        description="Acompanhe receita, pagamentos e pendências"
        actions={
          <>
            <Button variant="outline"><Download className="h-4 w-4" />Exportar</Button>
            <Button><Plus className="h-4 w-4" />Registrar pagamento</Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardHeader className="pb-2"><CardTitle className="text-xs font-medium text-muted-foreground">{c.label}</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-semibold tracking-tight">{c.value}</div></CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Receita mensal</CardTitle></CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.92 0.008 255)" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} tickFormatter={(v) => `R$${Math.round(v / 1000)}k`} />
                <RTooltip formatter={(v: number) => formatBRL(v)} />
                <Legend />
                <Bar dataKey="receita" fill="oklch(0.55 0.18 250)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="previsto" fill="oklch(0.85 0.05 250)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="border-b border-border p-4">
          <h3 className="font-medium">Histórico de pagamentos</h3>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Aluno</TableHead>
              <TableHead>Referência</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Método</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Valor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.slice(0, 20).map((p) => {
              const s = getStudent(p.studentId)!;
              return (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{p.reference}</TableCell>
                  <TableCell className="text-sm">{formatDate(p.date)}</TableCell>
                  <TableCell className="text-sm">{p.method}</TableCell>
                  <TableCell>
                    <Badge variant={p.status === "Pago" ? "secondary" : p.status === "Pendente" ? "outline" : "destructive"}>{p.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-semibold">{formatBRL(p.amount)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}