import { supabase } from "@/lib/supabase";
import { addProfilePhotoDisplayUrls, getProfilePhotoDisplayUrl } from "@/lib/profile-photos";
import type {
  InvoiceStatus,
  LessonStatus,
  Level,
  MakeupLesson,
  PaymentMethod,
} from "@/lib/students";

type TeacherRow = {
  name: string;
};

type DashboardStudent = {
  id: string;
  name: string;
  photo_url: string | null;
  photo_display_url: string | null;
  level: Level;
  objective: string | null;
  lesson_price: number;
  weekly_frequency: number;
  active: boolean;
};

type DashboardLesson = {
  id: string;
  student_id: string;
  start_time: string;
  duration_minutes: number;
  status: LessonStatus;
  students: {
    name: string;
    photo_url: string | null;
    photo_display_url: string | null;
    level: Level;
    objective: string | null;
  } | null;
};

type DashboardInvoice = {
  id: string;
  status: InvoiceStatus;
};

type DashboardPayment = {
  id: string;
  invoice_id: string;
  amount: number;
  payment_method: PaymentMethod;
  payment_date: string;
  invoices: {
    billing_period: string;
    students: {
      name: string;
      photo_url: string | null;
      photo_display_url: string | null;
      level: Level;
    } | null;
  } | null;
};

export type DashboardMakeup = MakeupLesson & {
  students: {
    name: string;
    photo_url: string | null;
    photo_display_url: string | null;
  } | null;
};

export type RevenuePoint = {
  month: string;
  receita: number;
};

export type DashboardData = {
  teacherName: string;
  stats: {
    totalStudents: number;
    activeStudents: number;
    monthRevenue: number;
    forecastRevenue: number;
    pendingInvoices: number;
    pendingMakeups: number;
  };
  revenueData: RevenuePoint[];
  todayLessons: DashboardLesson[];
  weekLessons: DashboardLesson[];
  recentPayments: DashboardPayment[];
  pendingMakeups: DashboardMakeup[];
};

export async function getDashboardData(userId: string) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const sixMonthsStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfWeek = new Date(now);
  endOfWeek.setDate(endOfWeek.getDate() + 7);
  endOfWeek.setHours(23, 59, 59, 999);

  const [teacher, students, lessons, invoices, payments, makeups] = await Promise.all([
    getTeacher(userId),
    listDashboardStudents(),
    listUpcomingLessons(startOfDay, endOfWeek),
    listOpenInvoices(),
    listRecentPayments(sixMonthsStart),
    listPendingMakeups(),
  ]);

  const activeStudents = students.filter((student) => student.active);
  const monthRevenue = payments
    .filter((payment) => new Date(payment.payment_date) >= monthStart)
    .reduce((sum, payment) => sum + Number(payment.amount), 0);
  const forecastRevenue = activeStudents.reduce(
    (sum, student) => sum + Number(student.lesson_price) * student.weekly_frequency * 4,
    0,
  );

  return {
    teacherName: teacher?.name || "Professor",
    stats: {
      totalStudents: students.length,
      activeStudents: activeStudents.length,
      monthRevenue,
      forecastRevenue,
      pendingInvoices: invoices.length,
      pendingMakeups: makeups.length,
    },
    revenueData: buildRevenueData(payments, now),
    todayLessons: getTodayLessons(lessons, now),
    weekLessons: lessons.slice(0, 6),
    recentPayments: payments.slice(0, 5),
    pendingMakeups: makeups,
  } satisfies DashboardData;
}

async function getTeacher(userId: string) {
  const { data, error } = await supabase
    .from("teachers")
    .select("name")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;

  return data as TeacherRow | null;
}

async function listDashboardStudents() {
  const { data, error } = await supabase
    .from("students")
    .select("id, name, photo_url, level, objective, lesson_price, weekly_frequency, active")
    .order("name", { ascending: true });

  if (error) throw error;

  return addProfilePhotoDisplayUrls((data ?? []) as DashboardStudent[]);
}

async function listUpcomingLessons(start: Date, end: Date) {
  const { data, error } = await supabase
    .from("lessons")
    .select(
      "id, student_id, start_time, duration_minutes, status, students(name, photo_url, level, objective)",
    )
    .gte("start_time", start.toISOString())
    .lte("start_time", end.toISOString())
    .neq("status", "canceled")
    .order("start_time", { ascending: true });

  if (error) throw error;

  return Promise.all(
    ((data ?? []) as DashboardLesson[]).map(async (lesson) => ({
      ...lesson,
      students: lesson.students
        ? {
            ...lesson.students,
            photo_display_url: await getProfilePhotoDisplayUrl(lesson.students.photo_url),
          }
        : null,
    })),
  );
}

async function listOpenInvoices() {
  const { data, error } = await supabase
    .from("invoices")
    .select("id, status")
    .in("status", ["pending", "partial", "overdue"]);

  if (error) throw error;

  return (data ?? []) as DashboardInvoice[];
}

async function listRecentPayments(since: Date) {
  const { data, error } = await supabase
    .from("payments")
    .select(
      "id, invoice_id, amount, payment_method, payment_date, invoices(billing_period, students(name, photo_url, level))",
    )
    .gte("payment_date", since.toISOString())
    .order("payment_date", { ascending: false });

  if (error) throw error;

  return Promise.all(
    ((data ?? []) as DashboardPayment[]).map(async (payment) => ({
      ...payment,
      invoices: payment.invoices
        ? {
            ...payment.invoices,
            students: payment.invoices.students
              ? {
                  ...payment.invoices.students,
                  photo_display_url: await getProfilePhotoDisplayUrl(
                    payment.invoices.students.photo_url,
                  ),
                }
              : null,
          }
        : null,
    })),
  );
}

async function listPendingMakeups() {
  const { data, error } = await supabase
    .from("makeup_lessons")
    .select(
      "id, student_id, original_lesson_id, makeup_lesson_id, original_date, scheduled_date, status, reason, students(name, photo_url)",
    )
    .eq("status", "pending")
    .order("original_date", { ascending: true });

  if (error) throw error;

  return Promise.all(
    ((data ?? []) as unknown as DashboardMakeup[]).map(async (makeup) => ({
      ...makeup,
      students: makeup.students
        ? {
            ...makeup.students,
            photo_display_url: await getProfilePhotoDisplayUrl(makeup.students.photo_url),
          }
        : null,
    })),
  );
}

function getTodayLessons(lessons: DashboardLesson[], now: Date) {
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);

  return lessons.filter((lesson) => {
    const date = new Date(lesson.start_time);
    return date >= startOfDay && date <= endOfDay;
  });
}

function buildRevenueData(payments: DashboardPayment[], now: Date) {
  return Array.from({ length: 6 }, (_item, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const month = date.toLocaleDateString("pt-BR", { month: "short" });
    const receita = payments
      .filter((payment) => {
        const paymentDate = new Date(payment.payment_date);
        return (
          paymentDate.getMonth() === date.getMonth() &&
          paymentDate.getFullYear() === date.getFullYear()
        );
      })
      .reduce((sum, payment) => sum + Number(payment.amount), 0);

    return { month, receita };
  });
}
