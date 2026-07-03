import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getStudent, lessons, payments, materials, makeupLessons } from "@/lib/mock-data";
import { formatBRL, formatDate, formatTime, initials } from "@/lib/format";
import { ArrowLeft, Mail, Phone, Calendar, Target, FileText, TrendingUp } from "lucide-react";

export const Route = createFileRoute("/students/$id")({
  loader: ({ params }) => {
    const s = getStudent(params.id);
    if (!s) throw notFound();
    return { student: s };
  },
  component: StudentProfile,
  notFoundComponent: () => (
    <div className="p-6"><p>Aluno não encontrado.</p></div>
  ),
});

function StudentProfile() {
  const { student } = Route.useLoaderData();
  const studentLessons = lessons.filter((l) => l.studentId === student.id);
  const studentPayments = payments.filter((p) => p.studentId === student.id);
  const studentMakeups = makeupLessons.filter((m) => m.studentId === student.id);
  const upcoming = studentLessons.filter((l) => new Date(l.date) >= new Date()).slice(0, 5);
  const past = studentLessons.filter((l) => new Date(l.date) < new Date()).slice(-5).reverse();

  return (
    <div className="p-6 space-y-6">
      <Link to="/students" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Voltar para alunos
      </Link>

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <Avatar className="h-16 w-16"><AvatarImage src={student.photo} /><AvatarFallback>{initials(student.name)}</AvatarFallback></Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold">{student.name}</h1>
            <Badge variant="secondary">{student.level}</Badge>
            {student.active ? <Badge className="bg-emerald-500/10 text-emerald-700 border-transparent">Ativo</Badge> : <Badge variant="outline">Inativo</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{student.objective}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline"><Mail className="h-4 w-4" />Email</Button>
          <Button><Phone className="h-4 w-4" />WhatsApp</Button>
        </div>
      </div>

      <Tabs defaultValue="data">
        <TabsList>
          <TabsTrigger value="data">Dados</TabsTrigger>
          <TabsTrigger value="financial">Financeiro</TabsTrigger>
          <TabsTrigger value="schedule">Agenda</TabsTrigger>
          <TabsTrigger value="materials">Materiais</TabsTrigger>
          <TabsTrigger value="progress">Evolução</TabsTrigger>
        </TabsList>

        <TabsContent value="data" className="grid gap-4 md:grid-cols-2">
          <Card><CardHeader><CardTitle className="text-base">Contato</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Email" value={student.email} />
              <Row label="Telefone" value={student.phone} />
              <Row label="Nascimento" value={student.birthDate} />
            </CardContent>
          </Card>
          <Card><CardHeader><CardTitle className="text-base">Aulas</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Idioma" value={student.language} />
              <Row label="Nível" value={student.level} />
              <Row label="Frequência" value={`${student.weeklyFrequency}x/semana`} />
              <Row label="Objetivo" value={student.objective} />
            </CardContent>
          </Card>
          <Card><CardHeader><CardTitle className="text-base">Pagamento</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Valor/aula" value={formatBRL(student.lessonPrice)} />
              <Row label="Forma" value={student.paymentMethod} />
              <Row label="Vencimento" value={`Dia ${student.dueDay}`} />
            </CardContent>
          </Card>
          <Card><CardHeader><CardTitle className="text-base">Observações</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground">{student.notes}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financial">
          <Card><CardHeader><CardTitle className="text-base">Histórico de pagamentos</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border">
              {studentPayments.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3 first:pt-0">
                  <div>
                    <p className="text-sm font-medium">{p.reference}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(p.date)} · {p.method}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={p.status === "Pago" ? "secondary" : p.status === "Pendente" ? "outline" : "destructive"}>{p.status}</Badge>
                    <span className="text-sm font-semibold">{formatBRL(p.amount)}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule" className="grid gap-4 md:grid-cols-2">
          <Card><CardHeader><CardTitle className="text-base">Próximas aulas</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {upcoming.length === 0 && <p className="text-sm text-muted-foreground">Nada agendado.</p>}
              {upcoming.map((l) => (
                <div key={l.id} className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
                  <span><Calendar className="mr-2 inline h-4 w-4 text-muted-foreground" />{formatDate(l.date)} · {formatTime(l.date)}</span>
                  <Badge variant="outline">{l.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card><CardHeader><CardTitle className="text-base">Histórico recente</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {past.map((l) => (
                <div key={l.id} className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
                  <span>{formatDate(l.date)} · {formatTime(l.date)}</span>
                  <Badge variant="secondary">{l.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="md:col-span-2"><CardHeader><CardTitle className="text-base">Reposições</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {studentMakeups.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma reposição.</p>}
              {studentMakeups.map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
                  <span>Original: {formatDate(m.originalDate)} · Motivo: {m.reason}</span>
                  <Badge variant={m.status === "Pendente" ? "outline" : "secondary"}>{m.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="materials">
          <Card><CardHeader><CardTitle className="text-base">Materiais compartilhados</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {materials.slice(0, 6).map((m) => (
                <div key={m.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-muted"><FileText className="h-4 w-4" /></div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.title}</p>
                    <p className="text-xs text-muted-foreground">{m.type} · {m.size}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="progress" className="grid gap-4 md:grid-cols-2">
          <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><Target className="h-4 w-4" />Objetivos</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground">{student.objective}. Progredindo consistentemente no nível {student.level}.</CardContent>
          </Card>
          <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="h-4 w-4" />Notas do professor</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground">Boa evolução na conversação. Trabalhar mais listening em contextos formais.</CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/60 pb-2 last:border-0 last:pb-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}