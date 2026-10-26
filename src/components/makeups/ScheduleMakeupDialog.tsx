import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { formatDate } from "@/lib/format";
import { scheduleMakeupLesson, type MakeupLesson } from "@/lib/students";

export function ScheduleMakeupDialog({
  makeup,
  onClose,
}: {
  makeup: MakeupLesson | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  const scheduleMutation = useMutation({
    mutationFn: ({
      makeupId,
      input,
    }: {
      makeupId: string;
      input: Parameters<typeof scheduleMakeupLesson>[1];
    }) => scheduleMakeupLesson(makeupId, input),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["student-profile", variables.input.student_id],
        }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["schedule-lessons"] }),
      ]);
      onClose();
      toast.success("Reposicao agendada.");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel agendar a reposicao.",
      );
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!makeup) return;

    const form = new FormData(event.currentTarget);
    const date = String(form.get("date") ?? "").trim();
    const startTime = String(form.get("start_time") ?? "").trim();
    const duration = Number(form.get("duration"));
    const notes = String(form.get("notes") ?? "").trim();
    const startDate = buildDateTime(date, startTime);
    const endDate = new Date(startDate.getTime() + duration * 60 * 1000);

    scheduleMutation.mutate({
      makeupId: makeup.id,
      input: {
        student_id: makeup.student_id,
        start_time: startDate.toISOString(),
        end_time: endDate.toISOString(),
        duration_minutes: duration,
        status: "makeup",
        notes: notes.length > 0 ? notes : null,
      },
    });
  }

  return (
    <Dialog open={!!makeup} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Agendar reposicao</DialogTitle>
          <DialogDescription>
            Escolha quando a aula pendente sera feita. A aula original foi em{" "}
            {makeup ? formatDate(makeup.original_date) : ""}.
          </DialogDescription>
        </DialogHeader>
        {makeup && (
          <MakeupScheduleForm
            makeup={makeup}
            onSubmit={handleSubmit}
            submitting={scheduleMutation.isPending}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function MakeupScheduleForm({
  makeup,
  onSubmit,
  submitting,
}: {
  makeup: MakeupLesson;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitting: boolean;
}) {
  const defaultDate = makeup.scheduled_date
    ? toInputDate(new Date(makeup.scheduled_date))
    : toInputDate(new Date());
  const defaultTime = makeup.scheduled_date
    ? toInputTime(new Date(makeup.scheduled_date))
    : toInputTime(new Date(makeup.original_date));

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Data" htmlFor="makeup_date">
          <Input id="makeup_date" name="date" type="date" defaultValue={defaultDate} required />
        </Field>
        <Field label="Horario" htmlFor="makeup_start_time">
          <Input
            id="makeup_start_time"
            name="start_time"
            type="time"
            step="900"
            defaultValue={defaultTime}
            required
          />
        </Field>
        <Field label="Duracao" htmlFor="makeup_duration">
          <Select name="duration" defaultValue="60" required>
            <SelectTrigger id="makeup_duration">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["45", "60", "90", "120"].map((duration) => (
                <SelectItem key={duration} value={duration}>
                  {duration} minutos
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Observacoes" htmlFor="makeup_notes">
        <Textarea
          id="makeup_notes"
          name="notes"
          rows={3}
          defaultValue={`Reposicao da aula de ${formatDate(makeup.original_date)}`}
        />
      </Field>
      <DialogFooter>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Agendar reposicao
        </Button>
      </DialogFooter>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function buildDateTime(date: string, time: string) {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(year!, month! - 1, day!, hours, minutes, 0, 0);
}

function toInputDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

function toInputTime(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
