import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { students } from "@/lib/mock-data";
import { formatBRL, initials } from "@/lib/format";
import { Plus, Search } from "lucide-react";

export const Route = createFileRoute("/students/")({
  head: () => ({ meta: [{ title: "Alunos — GenGlish" }] }),
  component: StudentsList,
});

function StudentsList() {
  const [q, setQ] = useState("");
  const filtered = students.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Alunos"
        description={`${students.length} alunos cadastrados`}
        actions={<Button><Plus className="h-4 w-4" />Novo aluno</Button>}
      />

      <div className="flex items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Buscar aluno..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
      </div>

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Aluno</TableHead>
              <TableHead>Nível</TableHead>
              <TableHead>Objetivo</TableHead>
              <TableHead>Frequência</TableHead>
              <TableHead className="text-right">Valor/aula</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((s) => (
              <TableRow key={s.id} className="cursor-pointer" onClick={() => {}}>
                <TableCell>
                  <Link to="/students/$id" params={{ id: s.id }} className="flex items-center gap-3">
                    <Avatar className="h-9 w-9"><AvatarImage src={s.photo} /><AvatarFallback>{initials(s.name)}</AvatarFallback></Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{s.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{s.email}</p>
                    </div>
                  </Link>
                </TableCell>
                <TableCell><Badge variant="secondary">{s.level}</Badge></TableCell>
                <TableCell className="text-sm text-muted-foreground">{s.objective}</TableCell>
                <TableCell className="text-sm">{s.weeklyFrequency}x/semana</TableCell>
                <TableCell className="text-right text-sm font-medium">{formatBRL(s.lessonPrice)}</TableCell>
                <TableCell>
                  {s.active ? (
                    <Badge className="bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 border-transparent">Ativo</Badge>
                  ) : (
                    <Badge variant="outline">Inativo</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}