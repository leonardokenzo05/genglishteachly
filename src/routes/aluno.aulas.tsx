import { createFileRoute } from "@tanstack/react-router";
import { Video } from "lucide-react";

import {
  EmptyState,
  PortalError,
  PortalLoading,
  PortalPageHeader,
  formatLongDate,
  usePortalLessons,
  usePortalMakeups,
} from "@/components/student/portal-shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTime } from "@/lib/format";
import type { PortalLesson } from "@/lib/student-portal";
import { lessonStatusLabels, makeupStatusLabels } from "@/lib/students";

export const Route = createFileRoute("/aluno/aulas")({
  head: () => ({ meta: [{ title: "Aulas - Area do aluno - GenGlish" }] }),
  component: StudentLessons,
});

const historyLimit = 30;

function StudentLessons() {
  const lessonsQuery = usePortalLessons();
  const makeupsQuery = usePortalMakeups();

  const now = Date.now();
  const lessons = lessonsQuery.data ?? [];
  const upcoming = lessons.filter(
    (lesson) =>
      (lesson.status === "scheduled" || lesson.status === "makeup") &&
      new Date(lesson.end_time).getTime() >= now,
  );
  const upcomingIds = new Set(upcoming.map((lesson) => lesson.id));
  const history = lessons
    .filter((lesson) => !upcomingIds.has(lesson.id) && new Date(lesson.start_time).getTime() < now)
    .reverse()
    .slice(0, historyLimit);
  const pendingMakeups = (makeupsQuery.data ?? []).filter((makeup) => makeup.status === "pending");

  return (
    <div className="space-y-6">
      <PortalPageHeader title="Aulas" description="Suas proximas aulas, reposicoes e historico." />

      {pendingMakeups.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Reposicoes pendentes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {pendingMakeups.map((makeup) => (
              <div
                key={makeup.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
              >
                <div>
                  <p className="font-medium capitalize">
                    Falta em {formatLongDate(makeup.original_date)}
                  </p>
                  <p className="text-muted-foreground">
                    {makeup.scheduled_date
                      ? `Reposicao marcada para ${formatLongDate(makeup.scheduled_date)} as ${formatTime(makeup.scheduled_date)}`
                      : "Combine a nova data com seu professor."}
                  </p>
                </div>
                <Badge variant="secondary">{makeupStatusLabels[makeup.status]}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Proximas aulas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {lessonsQuery.isLoading ? (
            <PortalLoading />
          ) : lessonsQuery.isError ? (
            <PortalError />
          ) : upcoming.length === 0 ? (
            <EmptyState>Nenhuma aula agendada.</EmptyState>
          ) : (
            upcoming.map((lesson) => <LessonRow key={lesson.id} lesson={lesson} showLink />)
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historico</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {lessonsQuery.isLoading ? (
            <PortalLoading />
          ) : lessonsQuery.isError ? (
            <PortalError />
          ) : history.length === 0 ? (
            <EmptyState>Nenhuma aula no historico ainda.</EmptyState>
          ) : (
            history.map((lesson) => <LessonRow key={lesson.id} lesson={lesson} />)
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function LessonRow({ lesson, showLink = false }: { lesson: PortalLesson; showLink?: boolean }) {
  const badgeVariant =
    lesson.status === "absence" || lesson.status === "canceled" ? "outline" : "secondary";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm">
      <div>
        <p className="font-medium capitalize">{formatLongDate(lesson.start_time)}</p>
        <p className="text-muted-foreground">
          {formatTime(lesson.start_time)} - {formatTime(lesson.end_time)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={badgeVariant}>{lessonStatusLabels[lesson.status]}</Badge>
        {showLink && lesson.meet_link && (
          <Button asChild size="sm" variant="outline">
            <a href={lesson.meet_link} target="_blank" rel="noreferrer">
              <Video className="h-4 w-4" />
              Entrar
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
