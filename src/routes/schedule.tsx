import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  UserX,
  XCircle,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PageHeader } from "@/components/layout/PageHeader";
import { formatTime, initials } from "@/lib/format";
import {
  createLessonWithAbsenceMakeup,
  createLessonsSkippingExisting,
  deleteLesson,
  lessonStatusLabels,
  listLessonsInRange,
  listStudents,
  syncLessonsWithGoogleCalendar,
  updateLesson,
  updateLessonStatus,
  type Lesson,
  type LessonInput,
  type LessonStatus,
  type Student,
} from "@/lib/students";

export const Route = createFileRoute("/schedule")({
  head: () => ({ meta: [{ title: "Agenda - GenGlish" }] }),
  component: Schedule,
});

type LessonForm = {
  studentId: string;
  date: string;
  startTime: string;
  duration: string;
  status: LessonStatus;
  notes: string;
};

type PendingMonthlyLessons = {
  studentName: string;
  lessons: LessonInput[];
};

type PendingAbsenceDecision =
  | { type: "create"; input: LessonInput }
  | { type: "update"; id: string; input: LessonInput }
  | { type: "status"; lesson: Lesson; status: LessonStatus };

const dayMs = 24 * 60 * 60 * 1000;
const durationOptions = ["45", "60", "90", "120"];
const statusOptions: LessonStatus[] = ["scheduled", "completed", "canceled", "makeup", "absence"];

const statusColors: Record<LessonStatus, string> = {
  scheduled:
    "border-blue-500/25 border-l-blue-500 bg-blue-500/10 text-blue-800 dark:bg-blue-500/20 dark:text-blue-100",
  completed:
    "border-emerald-500/25 border-l-emerald-500 bg-emerald-500/10 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100",
  canceled:
    "border-zinc-500/25 border-l-zinc-400 bg-zinc-500/10 text-zinc-600 dark:bg-zinc-500/20 dark:text-zinc-300",
  makeup:
    "border-amber-500/30 border-l-amber-500 bg-amber-500/15 text-amber-900 dark:bg-amber-500/20 dark:text-amber-100",
  absence:
    "border-red-500/25 border-l-red-500 bg-red-500/10 text-red-800 dark:bg-red-500/20 dark:text-red-100",
};

const statusDotColors: Record<LessonStatus, string> = {
  scheduled: "bg-blue-500",
  completed: "bg-emerald-500",
  canceled: "bg-zinc-400",
  makeup: "bg-amber-500",
  absence: "bg-red-500",
};

// Faixa exibida quando a semana nao tem aulas.
const defaultHourRange = { startHour: 8, endHour: 18 };
const minVisibleHours = 4;

const emptyStudents: Student[] = [];
const emptyLessons: Lesson[] = [];

function Schedule() {
  const queryClient = useQueryClient();
  const [weekOffset, setWeekOffset] = useState(0);
  const [selected, setSelected] = useState<Lesson | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [pendingMonthlyLessons, setPendingMonthlyLessons] = useState<PendingMonthlyLessons | null>(
    null,
  );
  const [pendingAbsenceDecision, setPendingAbsenceDecision] =
    useState<PendingAbsenceDecision | null>(null);
  const [pendingDeleteLesson, setPendingDeleteLesson] = useState<Lesson | null>(null);
  const [form, setForm] = useState<LessonForm>(() => buildInitialForm());

  const today = useMemo(() => startOfDay(new Date()), []);
  const weekStart = useMemo(() => {
    const start = startOfDay(new Date());
    // Semana comeca na segunda-feira.
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + weekOffset * 7);
    return start;
  }, [weekOffset]);
  const weekEnd = useMemo(() => new Date(weekStart.getTime() + 7 * dayMs), [weekStart]);

  const studentsQuery = useQuery({
    queryKey: ["students"],
    queryFn: listStudents,
  });

  const lessonsQuery = useQuery({
    queryKey: ["schedule-lessons", weekStart.toISOString(), weekEnd.toISOString()],
    queryFn: () => listLessonsInRange(weekStart.toISOString(), weekEnd.toISOString()),
  });

  const students = studentsQuery.data ?? emptyStudents;
  const activeStudents = students.filter((student) => student.active);
  const lessons = lessonsQuery.data ?? emptyLessons;
  const studentsById = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students],
  );

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const day = new Date(weekStart);
        day.setDate(day.getDate() + index);
        return day;
      }),
    [weekStart],
  );

  const lessonsByDay = days.map((day) =>
    lessons.filter((lesson) => sameDay(new Date(lesson.start_time), day)),
  );

  // Sabado e domingo so aparecem quando tem aula neles.
  const visibleDays = days
    .map((day, index) => ({ day, lessons: lessonsByDay[index]! }))
    .filter(({ day, lessons: dayLessons }) => !isWeekend(day) || dayLessons.length > 0);

  const weekLabel = formatWeekRange(days[0]!, days[6]!);
  const statusCounts = statusOptions.map((status) => ({
    status,
    count: lessons.filter((lesson) => lesson.status === status).length,
  }));

  const createMutation = useMutation({
    mutationFn: ({
      input,
      createMakeupForAbsence,
    }: {
      input: LessonInput;
      createMakeupForAbsence: boolean;
    }) => createLessonWithAbsenceMakeup(input, createMakeupForAbsence),
    onSuccess: async (_lessonId, variables) => {
      await invalidateSchedule(queryClient);
      setIsFormOpen(false);
      const recurringLessons =
        variables.input.status === "scheduled"
          ? buildMonthlyRecurringLessonInputs(variables.input)
          : [];
      if (recurringLessons.length > 0) {
        setPendingMonthlyLessons({
          studentName: studentsById.get(variables.input.student_id)?.name ?? "aluno",
          lessons: recurringLessons,
        });
      }
      toast.success(
        variables.input.status === "absence" && variables.createMakeupForAbsence
          ? "Falta registrada e reposicao pendente criada."
          : variables.input.status === "absence"
            ? "Falta registrada."
            : "Aula agendada.",
      );
    },
    onError: (error) => toast.error(getErrorMessage(error, "Nao foi possivel agendar a aula.")),
  });

  const monthlyLessonsMutation = useMutation({
    mutationFn: createLessonsSkippingExisting,
    onSuccess: async ({
      createdCount,
      skippedCount,
      googleSyncedCount,
      googleSkippedCount,
      googleFailedCount,
    }) => {
      await invalidateSchedule(queryClient);
      setPendingMonthlyLessons(null);
      const skippedMessage =
        skippedCount > 0
          ? ` ${skippedCount} ${skippedCount === 1 ? "aula ja existia" : "aulas ja existiam"} e foram ignoradas.`
          : "";
      const createdMessage =
        createdCount === 1
          ? `1 aula mensal agendada.${skippedMessage}`
          : `${createdCount} aulas mensais agendadas.${skippedMessage}`;

      if (createdCount > 0 && googleFailedCount > 0) {
        toast.warning(
          `${createdMessage} ${googleFailedCount} ${googleFailedCount === 1 ? "aula nao sincronizou" : "aulas nao sincronizaram"} com o Google Calendar.`,
        );
        return;
      }

      if (createdCount > 0 && googleSkippedCount === createdCount && googleSyncedCount === 0) {
        toast.info(`${createdMessage} Google Calendar nao esta conectado.`);
        return;
      }

      toast.success(createdMessage);
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Nao foi possivel agendar as proximas aulas.")),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      input,
      createMakeupForAbsence = false,
    }: {
      id: string;
      input: LessonInput;
      createMakeupForAbsence?: boolean;
    }) => updateLesson(id, input, createMakeupForAbsence),
    onSuccess: async () => {
      await invalidateSchedule(queryClient);
      setIsFormOpen(false);
      setEditingLessonId(null);
      toast.success("Aula atualizada.");
    },
    onError: (error) => toast.error(getErrorMessage(error, "Nao foi possivel atualizar a aula.")),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      createMakeupForAbsence = false,
    }: {
      id: string;
      status: LessonStatus;
      createMakeupForAbsence?: boolean;
    }) => updateLessonStatus(id, status, createMakeupForAbsence),
    onSuccess: async (_data, variables) => {
      await invalidateSchedule(queryClient);
      setSelected((lesson) =>
        lesson?.id === variables.id ? { ...lesson, status: variables.status } : lesson,
      );
      toast.success("Status atualizado.");
    },
    onError: (error) => toast.error(getErrorMessage(error, "Nao foi possivel alterar o status.")),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteLesson,
    onSuccess: async () => {
      await invalidateSchedule(queryClient);
      setSelected(null);
      setPendingDeleteLesson(null);
      toast.success("Aula excluida.");
    },
    onError: (error) => toast.error(getErrorMessage(error, "Nao foi possivel excluir a aula.")),
  });

  const monthGoogleSyncMutation = useMutation({
    mutationFn: async () => {
      const monthStart = startOfMonth(weekStart);
      const nextMonthStart = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
      const monthlyLessons = await listLessonsInRange(
        monthStart.toISOString(),
        nextMonthStart.toISOString(),
      );

      if (monthlyLessons.length === 0) {
        return {
          totalCount: 0,
          googleSyncedCount: 0,
          googleSkippedCount: 0,
          googleFailedCount: 0,
        };
      }

      const result = await syncLessonsWithGoogleCalendar(monthlyLessons.map((lesson) => lesson.id));

      return {
        totalCount: monthlyLessons.length,
        ...result,
      };
    },
    onSuccess: async ({ totalCount, googleSyncedCount, googleSkippedCount, googleFailedCount }) => {
      await invalidateSchedule(queryClient);

      if (totalCount === 0) {
        toast.info("Nao ha aulas neste mes para sincronizar.");
        return;
      }

      if (googleFailedCount > 0) {
        toast.warning(
          `${googleSyncedCount} ${googleSyncedCount === 1 ? "aula sincronizada" : "aulas sincronizadas"} com Google. ${googleFailedCount} ${googleFailedCount === 1 ? "falhou" : "falharam"}.`,
        );
        return;
      }

      if (googleSkippedCount === totalCount && googleSyncedCount === 0) {
        toast.info("Google Calendar nao esta conectado.");
        return;
      }

      toast.success(
        `${googleSyncedCount} ${googleSyncedCount === 1 ? "aula sincronizada" : "aulas sincronizadas"} com Google Calendar.`,
      );
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Nao foi possivel sincronizar com Google Calendar.")),
  });

  const isBusy =
    createMutation.isPending ||
    updateMutation.isPending ||
    statusMutation.isPending ||
    deleteMutation.isPending ||
    monthlyLessonsMutation.isPending ||
    monthGoogleSyncMutation.isPending;

  function openCreate(day?: Date, slot?: string) {
    setEditingLessonId(null);
    setSelected(null);
    setForm(buildInitialForm(day, slot, activeStudents[0]?.id));
    setIsFormOpen(true);
  }

  function openEdit(lesson: Lesson) {
    const lessonDate = new Date(lesson.start_time);
    setEditingLessonId(lesson.id);
    setSelected(null);
    setForm({
      studentId: lesson.student_id,
      date: toInputDate(lessonDate),
      startTime: toInputTime(lessonDate),
      duration: String(lesson.duration_minutes),
      status: lesson.status,
      notes: lesson.notes ?? "",
    });
    setIsFormOpen(true);
  }

  function saveLesson() {
    const input = buildLessonInput(form);
    if (editingLessonId) {
      const previousLesson = lessons.find((lesson) => lesson.id === editingLessonId);

      if (input.status === "absence" && previousLesson?.status !== "absence") {
        setPendingAbsenceDecision({ type: "update", id: editingLessonId, input });
        return;
      }

      updateMutation.mutate({ id: editingLessonId, input });
      return;
    }

    if (input.status === "absence") {
      setPendingAbsenceDecision({ type: "create", input });
      return;
    }

    createMutation.mutate({ input, createMakeupForAbsence: false });
  }

  function requestStatusChange(lesson: Lesson, status: LessonStatus) {
    if (status === "absence" && lesson.status !== "absence") {
      setPendingAbsenceDecision({ type: "status", lesson, status });
      return;
    }

    statusMutation.mutate({ id: lesson.id, status });
  }

  function resolveAbsenceDecision(createMakeupForAbsence: boolean) {
    if (!pendingAbsenceDecision) return;

    if (pendingAbsenceDecision.type === "create") {
      createMutation.mutate({
        input: pendingAbsenceDecision.input,
        createMakeupForAbsence,
      });
    } else if (pendingAbsenceDecision.type === "update") {
      updateMutation.mutate({
        id: pendingAbsenceDecision.id,
        input: pendingAbsenceDecision.input,
        createMakeupForAbsence,
      });
    } else {
      statusMutation.mutate({
        id: pendingAbsenceDecision.lesson.id,
        status: pendingAbsenceDecision.status,
        createMakeupForAbsence,
      });
    }

    setPendingAbsenceDecision(null);
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <PageHeader
        title="Agenda"
        description="Calendario semanal com aulas e horarios reais"
        actions={
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Sincronizar mes com Google Calendar"
                  onClick={() => monthGoogleSyncMutation.mutate()}
                  disabled={isBusy}
                >
                  {monthGoogleSyncMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Sincronizar mes com Google Calendar</TooltipContent>
            </Tooltip>
            <Button onClick={() => openCreate()} disabled={activeStudents.length === 0}>
              <Plus className="h-4 w-4" />
              Nova aula
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label="Semana anterior"
              onClick={() => setWeekOffset((week) => week - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" onClick={() => setWeekOffset(0)} disabled={weekOffset === 0}>
              Hoje
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Proxima semana"
              onClick={() => setWeekOffset((week) => week + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <h2 className="text-lg font-semibold">{weekLabel}</h2>
        </div>
        <StatusLegend counts={statusCounts} />
      </div>

      {studentsQuery.isLoading || lessonsQuery.isLoading ? (
        <Card>
          <CardContent className="grid min-h-72 place-items-center text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando agenda...
            </span>
          </CardContent>
        </Card>
      ) : studentsQuery.isError || lessonsQuery.isError ? (
        <Card>
          <CardContent className="py-8 text-sm text-destructive">
            Nao foi possivel carregar a agenda.
          </CardContent>
        </Card>
      ) : activeStudents.length === 0 ? (
        <Card>
          <CardContent className="flex min-h-72 flex-col items-center justify-center gap-3 text-center">
            <UserPlus className="h-8 w-8 text-muted-foreground" />
            <div>
              <p className="font-medium">Nenhum aluno ativo cadastrado</p>
              <p className="text-sm text-muted-foreground">
                Cadastre ou ative um aluno antes de agendar aulas.
              </p>
            </div>
            <Button asChild>
              <Link to="/students">
                <UserPlus className="h-4 w-4" />
                Ir para alunos
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <ScheduleGrid
            visibleDays={visibleDays}
            today={today}
            studentsById={studentsById}
            onCreate={openCreate}
            onSelect={setSelected}
          />

          <WeekList
            visibleDays={visibleDays}
            today={today}
            studentsById={studentsById}
            onCreate={openCreate}
            onSelect={setSelected}
          />
        </>
      )}

      <LessonDetailsDialog
        lesson={selected}
        student={selected ? studentsById.get(selected.student_id) : undefined}
        busy={isBusy}
        onClose={() => setSelected(null)}
        onEdit={openEdit}
        onRemove={setPendingDeleteLesson}
        onStatusChange={requestStatusChange}
      />

      <AlertDialog
        open={pendingDeleteLesson !== null}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) {
            setPendingDeleteLesson(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir esta aula?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDeleteLesson &&
                `${studentsById.get(pendingDeleteLesson.student_id)?.name ?? "Aluno removido"} · ${formatRecurringLessonDate(pendingDeleteLesson)}. `}
              Essa acao nao pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (pendingDeleteLesson) {
                  deleteMutation.mutate(pendingDeleteLesson.id);
                }
              }}
            >
              {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Excluir aula
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingAbsenceDecision !== null}
        onOpenChange={(open) => {
          if (!open && !isBusy) {
            setPendingAbsenceDecision(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deseja fazer reposicao desta aula?</AlertDialogTitle>
            <AlertDialogDescription>
              A aula sera marcada como falta. Se voce gerar a reposicao, ela ficara pendente no
              perfil do aluno para escolher data e horario depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBusy}>Cancelar</AlertDialogCancel>
            <Button
              variant="outline"
              disabled={isBusy}
              onClick={() => resolveAbsenceDecision(false)}
            >
              Nao gerar
            </Button>
            <AlertDialogAction disabled={isBusy} onClick={() => resolveAbsenceDecision(true)}>
              Gerar reposicao
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingMonthlyLessons !== null}
        onOpenChange={(open) => {
          if (!open && !monthlyLessonsMutation.isPending) {
            setPendingMonthlyLessons(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deseja agendar as proximas aulas deste mes?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>
                  O sistema vai repetir esta aula para {pendingMonthlyLessons?.studentName} no mesmo
                  dia da semana e horario, somente ate o fim deste mes.
                </p>
                <div className="rounded-md border bg-muted/40 p-3 text-foreground">
                  <p className="text-xs font-medium uppercase text-muted-foreground">Datas</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {pendingMonthlyLessons?.lessons.map((lesson) => (
                      <li key={lesson.start_time}>{formatRecurringLessonDate(lesson)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={monthlyLessonsMutation.isPending}>
              Agora nao
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={monthlyLessonsMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (pendingMonthlyLessons) {
                  monthlyLessonsMutation.mutate(pendingMonthlyLessons.lessons);
                }
              }}
            >
              {monthlyLessonsMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Agendar aulas
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <LessonFormDialog
        open={isFormOpen}
        editing={!!editingLessonId}
        form={form}
        students={activeStudents}
        busy={createMutation.isPending || updateMutation.isPending}
        onOpenChange={setIsFormOpen}
        onFormChange={setForm}
        onSave={saveLesson}
      />
    </div>
  );
}

type VisibleDay = { day: Date; lessons: Lesson[] };

function ScheduleGrid({
  visibleDays,
  today,
  studentsById,
  onCreate,
  onSelect,
}: {
  visibleDays: VisibleDay[];
  today: Date;
  studentsById: Map<string, Student>;
  onCreate: (day?: Date, slot?: string) => void;
  onSelect: (lesson: Lesson) => void;
}) {
  const { startHour, endHour } = getHourRange(visibleDays.flatMap(({ lessons }) => lessons));
  const hours = Array.from({ length: endHour - startHour }, (_, index) => startHour + index);
  const rangeMinutes = (endHour - startHour) * 60;
  const gridTemplateColumns = `3.5rem repeat(${visibleDays.length}, minmax(0, 1fr))`;

  return (
    <Card className="hidden overflow-hidden md:block">
      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid border-b" style={{ gridTemplateColumns }}>
            <div className="border-r" />
            {visibleDays.map(({ day }) => {
              const isToday = sameDay(day, today);
              return (
                <button
                  key={day.toISOString()}
                  onClick={() => onCreate(day)}
                  className={`border-r px-3 py-2 text-left transition last:border-r-0 hover:bg-accent/50 ${
                    isToday ? "bg-primary/5" : ""
                  }`}
                >
                  <div className="text-xs font-medium uppercase text-muted-foreground">
                    {day.toLocaleDateString("pt-BR", { weekday: "short" })}
                  </div>
                  <div
                    className={`mt-0.5 inline-grid h-8 min-w-8 place-items-center rounded-full text-lg font-semibold ${
                      isToday ? "bg-primary px-1.5 text-primary-foreground" : ""
                    }`}
                  >
                    {day.getDate()}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Altura ligada ao viewport para o dia inteiro caber sem rolar a pagina. */}
          <div className="grid h-[max(24rem,calc(100dvh-19rem))]" style={{ gridTemplateColumns }}>
            <div className="flex flex-col border-r">
              {hours.map((hour) => (
                <div
                  key={hour}
                  className="flex-1 border-b border-border/60 px-2 pt-1 text-[11px] font-medium text-muted-foreground last:border-b-0"
                >
                  {formatHourSlot(hour)}
                </div>
              ))}
            </div>

            {visibleDays.map(({ day, lessons }) => {
              const isToday = sameDay(day, today);
              return (
                <div
                  key={day.toISOString()}
                  className={`relative border-r last:border-r-0 ${isToday ? "bg-primary/[0.03]" : ""}`}
                >
                  <div className="flex h-full flex-col">
                    {hours.map((hour) => (
                      <button
                        key={hour}
                        aria-label={`Agendar aula ${day.toLocaleDateString("pt-BR")} as ${formatHourSlot(hour)}`}
                        onClick={() => onCreate(day, formatHourSlot(hour))}
                        className="flex-1 border-b border-border/60 transition last:border-b-0 hover:bg-accent/50"
                      />
                    ))}
                  </div>

                  {layoutDayLessons(lessons).map(({ lesson, column, columnCount }) => {
                    const start = new Date(lesson.start_time);
                    const offsetMinutes =
                      start.getHours() * 60 + start.getMinutes() - startHour * 60;
                    const top = (offsetMinutes / rangeMinutes) * 100;
                    const height = Math.min(
                      (lesson.duration_minutes / rangeMinutes) * 100,
                      100 - top,
                    );
                    const studentName =
                      studentsById.get(lesson.student_id)?.name ?? "Aluno removido";
                    return (
                      <button
                        key={lesson.id}
                        onClick={() => onSelect(lesson)}
                        title={`${studentName} · ${formatLessonTimeRange(lesson)} · ${lessonStatusLabels[lesson.status]}`}
                        style={{
                          top: `${top}%`,
                          height: `${height}%`,
                          left: `calc(${(column / columnCount) * 100}% + 2px)`,
                          width: `calc(${100 / columnCount}% - 4px)`,
                        }}
                        className={`absolute overflow-hidden rounded-md border border-l-[3px] px-1.5 py-1 text-left text-xs leading-tight shadow-sm transition hover:z-10 hover:shadow-md focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${statusColors[lesson.status]}`}
                      >
                        <div className="truncate font-semibold">{studentName}</div>
                        <div className="truncate opacity-80">{formatLessonTimeRange(lesson)}</div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
}

function WeekList({
  visibleDays,
  today,
  studentsById,
  onCreate,
  onSelect,
}: {
  visibleDays: VisibleDay[];
  today: Date;
  studentsById: Map<string, Student>;
  onCreate: (day?: Date, slot?: string) => void;
  onSelect: (lesson: Lesson) => void;
}) {
  return (
    <div className="space-y-3 md:hidden">
      {visibleDays.map(({ day, lessons }) => {
        const isToday = sameDay(day, today);
        const sortedLessons = [...lessons].sort(
          (left, right) => lessonStartMs(left) - lessonStartMs(right),
        );
        return (
          <Card key={day.toISOString()} className={isToday ? "border-primary/50" : ""}>
            <CardHeader className="flex-row items-center justify-between space-y-0 p-3 pb-2">
              <CardTitle className="flex items-baseline gap-2 text-sm">
                <span className={`text-lg ${isToday ? "text-primary" : ""}`}>{day.getDate()}</span>
                <span className="font-medium capitalize text-muted-foreground">
                  {day.toLocaleDateString("pt-BR", { weekday: "long" })}
                </span>
              </CardTitle>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label={`Agendar aula ${day.toLocaleDateString("pt-BR")}`}
                onClick={() => onCreate(day)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2 p-3 pt-0">
              {sortedLessons.length === 0 && (
                <p className="text-xs text-muted-foreground">Sem aulas</p>
              )}
              {sortedLessons.map((lesson) => (
                <button
                  key={lesson.id}
                  onClick={() => onSelect(lesson)}
                  className={`flex w-full items-center justify-between gap-3 rounded-md border border-l-[3px] px-3 py-2 text-left text-sm transition hover:shadow-sm ${statusColors[lesson.status]}`}
                >
                  <span className="truncate font-semibold">
                    {studentsById.get(lesson.student_id)?.name ?? "Aluno removido"}
                  </span>
                  <span className="shrink-0 text-xs opacity-80">
                    {formatLessonTimeRange(lesson)}
                  </span>
                </button>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function StatusLegend({ counts }: { counts: { status: LessonStatus; count: number }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {counts.map(({ status, count }) => (
        <li key={status} className="flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${statusDotColors[status]}`} />
          {lessonStatusLabels[status]}
          <span className="font-semibold text-foreground">{count}</span>
        </li>
      ))}
    </ul>
  );
}

function LessonDetailsDialog({
  lesson,
  student,
  busy,
  onClose,
  onEdit,
  onRemove,
  onStatusChange,
}: {
  lesson: Lesson | null;
  student?: Student;
  busy: boolean;
  onClose: () => void;
  onEdit: (lesson: Lesson) => void;
  onRemove: (lesson: Lesson) => void;
  onStatusChange: (lesson: Lesson, status: LessonStatus) => void;
}) {
  return (
    <Dialog open={!!lesson} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {lesson && (
          <>
            <DialogHeader>
              <DialogTitle>Detalhes da aula</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={student?.photo_display_url ?? undefined} />
                  <AvatarFallback>{initials(student?.name ?? "Aluno")}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-semibold">{student?.name ?? "Aluno removido"}</p>
                  <p className="text-sm text-muted-foreground">
                    {student?.level ?? "--"} · {student?.objective ?? "Sem objetivo informado"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <Info
                  label="Data"
                  value={new Date(lesson.start_time).toLocaleDateString("pt-BR")}
                />
                <Info label="Horario" value={formatTime(lesson.start_time)} />
                <Info label="Duracao" value={`${lesson.duration_minutes} min`} />
                <Info
                  label="Status"
                  value={<Badge variant="outline">{lessonStatusLabels[lesson.status]}</Badge>}
                />
              </div>

              {lesson.notes && (
                <div className="rounded-md border border-border p-3 text-sm">
                  <p className="text-xs text-muted-foreground">Observacoes</p>
                  <p className="mt-1">{lesson.notes}</p>
                </div>
              )}

              {lesson.google_calendar_sync_error && (
                <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                  <p className="text-xs font-medium">Erro no Google Calendar</p>
                  <p className="mt-1 break-words">{lesson.google_calendar_sync_error}</p>
                </div>
              )}

              {lesson.meet_link && (
                <Button variant="secondary" asChild>
                  <a href={lesson.meet_link} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-4 w-4" />
                    Abrir Google Meet
                  </a>
                </Button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => onStatusChange(lesson, "completed")}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Concluir
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => onStatusChange(lesson, "canceled")}
                >
                  <XCircle className="h-4 w-4" />
                  Cancelar
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => onStatusChange(lesson, "absence")}
                >
                  <UserX className="h-4 w-4" />
                  Falta
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => onEdit(lesson)}>
                  <Pencil className="h-4 w-4" />
                  Editar
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => onRemove(lesson)}>
                  <Trash2 className="h-4 w-4" />
                  Excluir
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function LessonFormDialog({
  open,
  editing,
  form,
  students,
  busy,
  onOpenChange,
  onFormChange,
  onSave,
}: {
  open: boolean;
  editing: boolean;
  form: LessonForm;
  students: Student[];
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onFormChange: (form: LessonForm) => void;
  onSave: () => void;
}) {
  const selectedStudent = students.find((student) => student.id === form.studentId);
  const canSave = !!form.studentId && !!form.date && !!form.startTime && Number(form.duration) > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Editar aula" : "Nova aula"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>Aluno</Label>
            <Select
              value={form.studentId}
              onValueChange={(studentId) => onFormChange({ ...form, studentId })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione um aluno" />
              </SelectTrigger>
              <SelectContent>
                {students.map((student) => (
                  <SelectItem key={student.id} value={student.id}>
                    {student.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Data">
              <Input
                type="date"
                value={form.date}
                onChange={(event) => onFormChange({ ...form, date: event.target.value })}
              />
            </Field>
            <Field label="Horario">
              <Input
                type="time"
                step="900"
                value={form.startTime}
                onChange={(event) => onFormChange({ ...form, startTime: event.target.value })}
              />
            </Field>
            <Field label="Duracao">
              <Select
                value={form.duration}
                onValueChange={(duration) => onFormChange({ ...form, duration })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {durationOptions.map((duration) => (
                    <SelectItem key={duration} value={duration}>
                      {duration} minutos
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="grid gap-2">
            <Label>Status</Label>
            <Select
              value={form.status}
              onValueChange={(status) => onFormChange({ ...form, status: status as LessonStatus })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((status) => (
                  <SelectItem key={status} value={status}>
                    {lessonStatusLabels[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>Observacoes</Label>
            <Textarea
              value={form.notes}
              onChange={(event) => onFormChange({ ...form, notes: event.target.value })}
              placeholder="Tema da aula, foco ou combinados"
            />
          </div>

          {selectedStudent && (
            <div className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
              {selectedStudent.level} · {selectedStudent.objective ?? "Sem objetivo"} ·{" "}
              {selectedStudent.weekly_frequency}x por semana
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button disabled={!canSave || busy} onClick={onSave}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar aula
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      {children}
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

function buildInitialForm(day = new Date(), slot = "09:00", studentId = ""): LessonForm {
  return {
    studentId,
    date: toInputDate(day),
    startTime: slot,
    duration: "60",
    status: "scheduled",
    notes: "",
  };
}

function buildLessonInput(form: LessonForm): LessonInput {
  const startDate = buildDateTime(form.date, form.startTime);
  const duration = Number(form.duration);
  const endDate = new Date(startDate.getTime() + duration * 60 * 1000);

  return {
    student_id: form.studentId,
    start_time: startDate.toISOString(),
    end_time: endDate.toISOString(),
    duration_minutes: duration,
    status: form.status,
    notes: form.notes.trim() || null,
  };
}

function buildMonthlyRecurringLessonInputs(baseLesson: LessonInput) {
  const baseStart = new Date(baseLesson.start_time);
  const baseMonth = baseStart.getMonth();
  const duration = baseLesson.duration_minutes;
  const recurringLessons: LessonInput[] = [];
  const nextStart = new Date(baseStart);

  while (true) {
    nextStart.setDate(nextStart.getDate() + 7);
    if (nextStart.getMonth() !== baseMonth) break;

    const nextEnd = new Date(nextStart.getTime() + duration * 60 * 1000);
    recurringLessons.push({
      ...baseLesson,
      start_time: nextStart.toISOString(),
      end_time: nextEnd.toISOString(),
      status: "scheduled",
    });
  }

  return recurringLessons;
}

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function sameDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function isWeekend(date: Date) {
  return date.getDay() === 0 || date.getDay() === 6;
}

function lessonStartMs(lesson: Lesson) {
  return new Date(lesson.start_time).getTime();
}

// Do primeiro horario com aula ate o fim da ultima aula, sem buracos no meio.
function getHourRange(lessons: Lesson[]) {
  if (lessons.length === 0) return defaultHourRange;

  let startHour = 24;
  let endHour = 0;
  for (const lesson of lessons) {
    const start = new Date(lesson.start_time);
    const startMinutes = start.getHours() * 60 + start.getMinutes();
    startHour = Math.min(startHour, start.getHours());
    endHour = Math.max(endHour, Math.ceil((startMinutes + lesson.duration_minutes) / 60));
  }
  endHour = Math.min(endHour, 24);

  if (endHour - startHour < minVisibleHours) {
    endHour = Math.min(24, startHour + minVisibleHours);
    startHour = Math.max(0, endHour - minVisibleHours);
  }

  return { startHour, endHour };
}

type PositionedLesson = { lesson: Lesson; column: number; columnCount: number };

// Aulas sobrepostas no mesmo dia dividem a largura da coluna.
function layoutDayLessons(dayLessons: Lesson[]) {
  const sorted = [...dayLessons].sort((left, right) => lessonStartMs(left) - lessonStartMs(right));
  const positioned: PositionedLesson[] = [];
  let cluster: PositionedLesson[] = [];
  let columnEnds: number[] = [];
  let clusterEnd = -Infinity;

  const closeCluster = () => {
    for (const item of cluster) item.columnCount = columnEnds.length;
    cluster = [];
    columnEnds = [];
  };

  for (const lesson of sorted) {
    const start = lessonStartMs(lesson);
    const end = start + lesson.duration_minutes * 60 * 1000;
    if (start >= clusterEnd) closeCluster();

    let column = columnEnds.findIndex((columnEnd) => columnEnd <= start);
    if (column === -1) {
      column = columnEnds.length;
      columnEnds.push(end);
    } else {
      columnEnds[column] = end;
    }

    const item = { lesson, column, columnCount: 1 };
    cluster.push(item);
    positioned.push(item);
    clusterEnd = Math.max(clusterEnd, end);
  }
  closeCluster();

  return positioned;
}

function buildDateTime(date: string, time: string) {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(year!, month! - 1, day!, hours, minutes, 0, 0);
}

function toInputDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function toInputTime(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function formatWeekRange(start: Date, end: Date) {
  const year = end.getFullYear();
  if (start.getMonth() === end.getMonth()) {
    const month = end.toLocaleDateString("pt-BR", { month: "long" });
    return `${start.getDate()} – ${end.getDate()} de ${month} de ${year}`;
  }

  const format = (date: Date) =>
    date.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
  return `${format(start)} – ${format(end)} de ${year}`;
}

function formatHourSlot(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function formatLessonTimeRange(lesson: Lesson) {
  const end = new Date(lessonStartMs(lesson) + lesson.duration_minutes * 60 * 1000);
  return `${formatTime(lesson.start_time)} – ${formatTime(end)}`;
}

function formatRecurringLessonDate(lesson: Pick<LessonInput, "start_time">) {
  const date = new Date(lesson.start_time);
  const day = date.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  });

  return `${day}, ${formatTime(lesson.start_time)}`;
}

async function invalidateSchedule(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["schedule-lessons"] }),
    queryClient.invalidateQueries({ queryKey: ["student-profile"] }),
  ]);
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
