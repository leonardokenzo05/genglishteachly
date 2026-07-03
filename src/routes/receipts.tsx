import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { receipts, getStudent } from "@/lib/mock-data";
import { formatBRL, formatDate } from "@/lib/format";
import { Plus, Download, FileText } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/receipts")({
  head: () => ({ meta: [{ title: "Recibos — GenGlish" }] }),
  component: Receipts,
});

function Receipts() {
  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Recibos"
        description="Gere e gerencie recibos em PDF"
        actions={<Button><Plus className="h-4 w-4" />Novo recibo</Button>}
      />

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Número</TableHead>
              <TableHead>Aluno</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead>Data</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {receipts.map((r) => {
              const s = getStudent(r.studentId)!;
              return (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-sm">{r.number}</TableCell>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.description}</TableCell>
                  <TableCell className="text-sm">{formatDate(r.date)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatBRL(r.amount)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => toast.success(`Recibo ${r.number} baixado`)}>
                      <Download className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => toast.info("Visualizando recibo")}>
                      <FileText className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}