import { supabase } from "@/lib/supabase";
import type { LessonStatus, MakeupStatus } from "@/lib/students";

type ReportStudent = {
  id: string;
  active: boolean;
};

type ReportLesson = {
  id: string;
  duration_minutes: number;
  status: LessonStatus;
};

type ReportMakeupLesson = {
  id: string;
  status: MakeupStatus;
};

type ReportPayment = {
  id: string;
  amount: number;
  payment_date: string;
};

export type ReportRevenuePoint = {
  month: string;
  receita: number;
};

export type ReportLessonStatusPoint = {
  name: string;
  value: number;
  color: string;
};

export type ReportsData = {
  stats: {
    completedLessons: number;
    hoursWorked: number;
    absences: number;
    completedMakeups: number;
    activeStudents: number;
    inactiveStudents: number;
  };
  revenue: ReportRevenuePoint[];
  lessonStatusDistribution: ReportLessonStatusPoint[];
};

const lessonStatusReportConfig: Record<LessonStatus, { name: string; color: string }> = {
  completed: { name: "Concluidas", color: "var(--status-completed)" },
  scheduled: { name: "Agendadas", color: "var(--status-scheduled)" },
  absence: { name: "Faltas", color: "var(--status-absence)" },
  canceled: { name: "Canceladas", color: "var(--status-canceled)" },
  makeup: { name: "Reposicoes", color: "var(--status-makeup)" },
};

const lessonStatusOrder: LessonStatus[] = [
  "completed",
  "scheduled",
  "absence",
  "canceled",
  "makeup",
];

export async function getReportsData() {
  const now = new Date();
  const sixMonthsStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [students, lessons, makeupLessons, payments] = await Promise.all([
    listReportStudents(),
    listReportLessons(),
    listReportMakeupLessons(),
    listReportPayments(sixMonthsStart),
  ]);

  const completedLessons = lessons.filter((lesson) => lesson.status === "completed");
  const activeStudents = students.filter((student) => student.active).length;

  return {
    stats: {
      completedLessons: completedLessons.length,
      hoursWorked: completedLessons.reduce(
        (sum, lesson) => sum + Number(lesson.duration_minutes) / 60,
        0,
      ),
      absences: lessons.filter((lesson) => lesson.status === "absence").length,
      completedMakeups: makeupLessons.filter((makeup) => makeup.status === "completed").length,
      activeStudents,
      inactiveStudents: students.length - activeStudents,
    },
    revenue: buildRevenueData(payments, now),
    lessonStatusDistribution: buildLessonStatusDistribution(lessons),
  } satisfies ReportsData;
}

async function listReportStudents() {
  const { data, error } = await supabase
    .from("students")
    .select("id, active")
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as ReportStudent[];
}

async function listReportLessons() {
  const { data, error } = await supabase
    .from("lessons")
    .select("id, duration_minutes, status")
    .order("start_time", { ascending: false });

  if (error) throw error;

  return (data ?? []) as ReportLesson[];
}

async function listReportMakeupLessons() {
  const { data, error } = await supabase
    .from("makeup_lessons")
    .select("id, status")
    .order("original_date", { ascending: false });

  if (error) throw error;

  return (data ?? []) as ReportMakeupLesson[];
}

async function listReportPayments(since: Date) {
  const { data, error } = await supabase
    .from("payments")
    .select("id, amount, payment_date")
    .gte("payment_date", since.toISOString())
    .order("payment_date", { ascending: false });

  if (error) throw error;

  return (data ?? []) as ReportPayment[];
}

function buildRevenueData(payments: ReportPayment[], now: Date) {
  return Array.from({ length: 6 }, (_item, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const receita = payments
      .filter((payment) => isSamePaymentMonth(payment.payment_date, date))
      .reduce((sum, payment) => sum + Number(payment.amount), 0);

    return {
      month: date.toLocaleDateString("pt-BR", { month: "short" }),
      receita,
    };
  });
}

function buildLessonStatusDistribution(lessons: ReportLesson[]) {
  return lessonStatusOrder.map((status) => {
    const config = lessonStatusReportConfig[status];

    return {
      ...config,
      value: lessons.filter((lesson) => lesson.status === status).length,
    };
  });
}

function isSamePaymentMonth(paymentDate: string, monthDate: Date) {
  const date = new Date(paymentDate);
  return date.getMonth() === monthDate.getMonth() && date.getFullYear() === monthDate.getFullYear();
}
