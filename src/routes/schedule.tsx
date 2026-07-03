import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { lessons, getStudent, type Lesson } from "@/lib/mock-data";
import { formatTime, initials } from "@/lib/format";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

export const Route = createFileRoute("/schedule")({
  head: () => ({ meta: [{ title: "Agenda — GenGlish" }] }),
  component: Schedule,
});

const statusColors: Record<string, string> = {
  Agendada: "bg-blue-500/10 text-blue-700 border-blue-500/20",
  Concluída: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
  Cancelada: "bg-zinc-500/10 text-zinc-700 border-zinc-500/20",
  Reposição: "bg-amber-500/10 text-amber-700 border-amber-500/20",
  Falta: "bg-red-500/10 text-red-700 border-red-500/20",
};

function Schedule() {
  const [weekOffset, setWeekOffset] = useState(0);
  const [selected, setSelected] = useState<Lesson | null>(null);

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const start = new Date(now);
  start.setDate(start.getDate() - start.getDay() + weekOffset * 7);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });

  const lessonsByDay = days.map((day) =>
    lessons
      .filter((l) => {
        const ld = new Date(l.date);
        return ld.getDate() === day.getDate() && ld.getMonth() === day.getMonth() && ld.getFullYear() === day.getFullYear();
      })
      .sort((a, b) => a.date.localeCompare(b.date))
  );

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Agenda"
        description="Visão semanal das suas aulas"
        actions={
          <>
            <Button variant="outline" size="icon" onClick={() => setWeekOffset((w) => w - 1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" onClick={() => setWeekOffset(0)}>Hoje</Button>
            <Button variant="outline" size="icon" onClick={() => setWeekOffset((w) => w + 1)}><ChevronRight className="h-4 w-4" /></Button>
            <Button><Plus className="h-4 w-4" />Nova aula</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
        {days.map((day, i) => {
          const isToday = day.getTime() === now.getTime();
          return (
            <Card key={i} className={isToday ? "border-primary/50" : ""}>
              <CardHeader className="pb-2">
                <div className="flex items-baseline justify-between">
                  <CardTitle className="text-xs uppercase text-muted-foreground">
                    {day.toLocaleDateString("pt-BR", { weekday: "short" })}
                  </CardTitle>
                  <span className={`text-lg font-semibold ${isToday ? "text-primary" : ""}`}>{day.getDate()}</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 p-3 pt-0">
                {lessonsByDay[i]!.length === 0 && (
                  <p className="text-xs text-muted-foreground/60">—</p>
                )}
                {lessonsByDay[i]!.map((l) => {
                  const s = getStudent(l.studentId)!;
                  return (
                    <button
                      key={l.id}
                      onClick={() => setSelected(l)}
                      className={`w-full rounded-md border p-2 text-left transition hover:shadow-sm ${statusColors[l.status]}`}
                    >
                      <div className="text-[11px] font-medium opacity-80">{formatTime(l.date)}</div>
                      <div className="truncate text-xs font-semibold">{s.name}</div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          {selected && (() => {
            const s = getStudent(selected.studentId)!;
            return (
              <>
                <DialogHeader>
                  <DialogTitle>Detalhes da aula</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12"><AvatarImage src={s.photo} /><AvatarFallback>{initials(s.name)}</AvatarFallback></Avatar>
                    <div>
                      <p className="font-semibold">{s.name}</p>
                      <p className="text-sm text-muted-foreground">{s.level} · {s.objective}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <Info label="Data" value={new Date(selected.date).toLocaleDateString("pt-BR")} />
                    <Info label="Horário" value={formatTime(selected.date)} />
                    <Info label="Duração" value={`${selected.duration} min`} />
                    <Info label="Status" value={<Badge variant="outline">{selected.status}</Badge>} />
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1">Editar</Button>
                    <Button className="flex-1">Marcar concluída</Button>
                  </div>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-md border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-1 font-medium">{value}</div>
    </div>
  );
}