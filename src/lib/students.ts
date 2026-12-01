import { supabase } from "@/lib/supabase";
import {
  addProfilePhotoDisplayUrl,
  addProfilePhotoDisplayUrls,
  uploadStudentPhoto,
} from "@/lib/profile-photos";
import { syncGoogleCalendarLesson } from "@/lib/google";

export type Level = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type PaymentMethod = "pix" | "credit_card" | "cash" | "bank_transfer" | "boleto";
export type LessonStatus = "scheduled" | "completed" | "canceled" | "makeup" | "absence";
export type InvoiceStatus = "pending" | "paid" | "partial" | "overdue" | "canceled";
export type MaterialType = "pdf" | "docx" | "slides" | "video" | "link" | "note";
export type MakeupStatus = "pending" | "completed" | "canceled";

export type Student = {
  id: string;
  teacher_id: string;
  name: string;
  email: string | null;
  phone: string;
  cpf_cnpj: string | null;
  photo_url: string | null;
  photo_display_url: string | null;
  birth_date: string | null;
  language: string;
  level: Level;
  objective: string | null;
  lesson_price: number;
  weekly_frequency: number;
  payment_method: PaymentMethod;
  due_day: number;
  notes: string | null;
  guardian_name: string | null;
  guardian_cpf: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  active: boolean;
  // Conta do Supabase Auth do aluno na area do aluno (null = sem acesso).
  auth_user_id?: string | null;
  joined_at: string;
  created_at: string;
  updated_at: string;
};

export type StudentInput = {
  teacher_id: string;
  name: string;
  email: string | null;
  phone: string;
  cpf_cnpj: string | null;
  photo_file?: File | null;
  birth_date: string | null;
  language: string;
  level: Level;
  objective: string | null;
  lesson_price: number;
  weekly_frequency: number;
  payment_method: PaymentMethod;
  due_day: number;
  notes: string | null;
  guardian_name: string | null;
  guardian_cpf: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
};

export type StudentUpdateInput = Omit<StudentInput, "teacher_id">;

export type StudentDeactivationResult = {
  canceledLessonsCount: number;
  canceledMakeupsCount: number;
  canceledInvoicesCount: number;
  googleFailedCount: number;
};

export type RecurringInvoiceStudent = Pick<
  Student,
  "id" | "lesson_price" | "weekly_frequency" | "payment_method" | "due_day"
>;

export type Lesson = {
  id: string;
  student_id: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: LessonStatus;
  meet_link: string | null;
  google_calendar_event_id: string | null;
  google_calendar_id: string | null;
  google_calendar_synced_at: string | null;
  google_calendar_sync_error: string | null;
  notes: string | null;
};

export type LessonInput = {
  student_id: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: LessonStatus;
  notes: string | null;
};

export type BulkLessonResult = {
  createdCount: number;
  skippedCount: number;
  googleSyncedCount: number;
  googleSkippedCount: number;
  googleFailedCount: number;
};

export type GoogleLessonSyncResult = Pick<
  BulkLessonResult,
  "googleSyncedCount" | "googleSkippedCount" | "googleFailedCount"
>;

export type Invoice = {
  id: string;
  student_id: string;
  billing_period: string;
  amount_original: number;
  amount_paid: number;
  discount: number;
  interest: number;
  fine: number;
  status: InvoiceStatus;
  due_date: string;
  payment_date: string | null;
  payment_method: PaymentMethod | null;
  notes: string | null;
};

export type Payment = {
  id: string;
  invoice_id: string;
  amount: number;
  payment_method: PaymentMethod;
  payment_date: string;
  receipt_file_path: string | null;
  notes: string | null;
  created_at: string;
};

export type PaymentInput = {
  invoice_id: string;
  amount: number;
  payment_method: PaymentMethod;
  payment_date: string;
  notes: string | null;
};

export type MakeupLesson = {
  id: string;
  student_id: string;
  original_lesson_id: string | null;
  makeup_lesson_id: string | null;
  original_date: string;
  scheduled_date: string | null;
  status: MakeupStatus;
  reason: string | null;
};

export type StudentMaterialShare = {
  material_id: string;
  materials: {
    id: string;
    title: string;
    description: string | null;
    category: string;
    type: MaterialType;
    tags: string[] | null;
    size_bytes: number | null;
    file_path: string | null;
    external_url: string | null;
  } | null;
};

export const levelOptions: Level[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export const paymentMethodOptions: { value: PaymentMethod; label: string }[] = [
  { value: "pix", label: "Pix" },
  { value: "credit_card", label: "Cartao" },
  { value: "cash", label: "Dinheiro" },
  { value: "bank_transfer", label: "Transferencia" },
  { value: "boleto", label: "Boleto" },
];

export const paymentMethodLabels = Object.fromEntries(
  paymentMethodOptions.map((option) => [option.value, option.label]),
) as Record<PaymentMethod, string>;

export const lessonStatusLabels: Record<LessonStatus, string> = {
  scheduled: "Agendada",
  completed: "Concluida",
  canceled: "Cancelada",
  makeup: "Reposicao",
  absence: "Falta",
};

export const invoiceStatusLabels: Record<InvoiceStatus, string> = {
  pending: "Pendente",
  paid: "Pago",
  partial: "Parcial",
  overdue: "Atrasado",
  canceled: "Cancelado",
};

export const materialTypeLabels: Record<MaterialType, string> = {
  pdf: "PDF",
  docx: "DOCX",
  slides: "Slides",
  video: "Video",
  link: "Link",
  note: "Anotação",
};

export const makeupStatusLabels: Record<MakeupStatus, string> = {
  pending: "Pendente",
  completed: "Realizada",
  canceled: "Cancelada",
};

export async function listStudents() {
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .order("name", { ascending: true });

  if (error) throw error;

  return addProfilePhotoDisplayUrls((data ?? []) as Student[]);
}

export async function getStudentById(id: string) {
  const { data, error } = await supabase.from("students").select("*").eq("id", id).maybeSingle();

  if (error) throw error;

  return data ? addProfilePhotoDisplayUrl(data as Student) : null;
}

export async function getStudentProfileData(id: string) {
  const [student, lessons, invoices, makeups, materialShares] = await Promise.all([
    getStudentById(id),
    listStudentLessons(id),
    listStudentInvoices(id),
    listStudentMakeups(id),
    listStudentMaterials(id),
  ]);
  const payments =
    invoices.length > 0 ? await listInvoicePayments(invoices.map((invoice) => invoice.id)) : [];

  return { student, lessons, invoices, payments, makeups, materialShares };
}

export async function createStudent(input: StudentInput) {
  const { photo_file, ...studentInput } = input;
  const photoPath = photo_file ? await uploadStudentPhoto(photo_file) : null;

  const { data, error } = await supabase
    .from("students")
    .insert({ ...studentInput, photo_url: photoPath })
    .select("id")
    .single();

  if (error) {
    if (photoPath) {
      await supabase.storage.from("profile-photos").remove([photoPath]);
    }
    throw error;
  }

  return data.id as string;
}

export async function updateStudent(id: string, input: StudentUpdateInput) {
  const { photo_file, ...studentInput } = input;
  const photoPath = photo_file ? await uploadStudentPhoto(photo_file) : null;
  const updateInput = photoPath ? { ...studentInput, photo_url: photoPath } : studentInput;

  const { error } = await supabase.from("students").update(updateInput).eq("id", id);

  if (error) {
    if (photoPath) {
      await supabase.storage.from("profile-photos").remove([photoPath]);
    }
    throw error;
  }
}

export async function setStudentActive(id: string, active: boolean) {
  // Pending items are canceled before the status change so a failure leaves the student active
  // and the teacher can retry. Reactivating does not restore canceled items.
  const deactivation = active ? null : await cancelPendingStudentItems(id);

  const { error } = await supabase.from("students").update({ active }).eq("id", id);

  if (error) throw error;

  return deactivation;
}

export async function listLessonsInRange(start: string, end: string) {
  const { data, error } = await supabase
    .from("lessons")
    .select(
      "id, student_id, start_time, end_time, duration_minutes, status, meet_link, google_calendar_event_id, google_calendar_id, google_calendar_synced_at, google_calendar_sync_error, notes",
    )
    .gte("start_time", start)
    .lt("start_time", end)
    .order("start_time", { ascending: true });

  if (error) throw error;

  return (data ?? []) as Lesson[];
}

export async function createLesson(input: LessonInput) {
  const { data, error } = await supabase.from("lessons").insert(input).select("id").single();

  if (error) throw error;

  await syncLessonWithGoogle("upsert", data.id as string);

  return data.id as string;
}

export async function createLessonWithAbsenceMakeup(
  input: LessonInput,
  createMakeupForAbsence: boolean,
) {
  const lessonId = await createLesson(input);

  if (input.status === "absence" && createMakeupForAbsence) {
    await createPendingMakeupForLesson(lessonId);
  }

  return lessonId;
}

export async function createLessonsSkippingExisting(
  inputs: LessonInput[],
): Promise<BulkLessonResult> {
  if (inputs.length === 0) {
    return {
      createdCount: 0,
      skippedCount: 0,
      googleSyncedCount: 0,
      googleSkippedCount: 0,
      googleFailedCount: 0,
    };
  }

  const studentId = inputs[0]!.student_id;
  const starts = inputs.map((input) => input.start_time);
  const { data: existingLessons, error: existingError } = await supabase
    .from("lessons")
    .select("start_time")
    .eq("student_id", studentId)
    .in("start_time", starts);

  if (existingError) throw existingError;

  const existingStarts = new Set(
    (existingLessons ?? []).map((lesson) => new Date(lesson.start_time).getTime()),
  );
  const lessonsToCreate = inputs.filter(
    (input) => !existingStarts.has(new Date(input.start_time).getTime()),
  );

  if (lessonsToCreate.length === 0) {
    return {
      createdCount: 0,
      skippedCount: inputs.length,
      googleSyncedCount: 0,
      googleSkippedCount: 0,
      googleFailedCount: 0,
    };
  }

  const { data, error } = await supabase.from("lessons").insert(lessonsToCreate).select("id");

  if (error) throw error;

  const createdIds = (data ?? []).map((lesson) => lesson.id as string);
  const googleResults = await syncLessonsWithGoogle("upsert", createdIds);

  return {
    createdCount: createdIds.length,
    skippedCount: inputs.length - createdIds.length,
    ...googleResults,
  };
}

export async function updateLesson(id: string, input: LessonInput, createMakeupForAbsence = false) {
  const { error } = await supabase.from("lessons").update(input).eq("id", id);

  if (error) throw error;

  if (input.status === "absence" && createMakeupForAbsence) {
    await createPendingMakeupForLesson(id);
  }

  if (input.status === "completed") {
    await completeMakeupForLesson(id);
  }

  await syncLessonWithGoogle("upsert", id);
}

export async function updateLessonStatus(
  id: string,
  status: LessonStatus,
  createMakeupForAbsence = false,
) {
  const { error } = await supabase.from("lessons").update({ status }).eq("id", id);

  if (error) throw error;

  if (status === "absence" && createMakeupForAbsence) {
    await createPendingMakeupForLesson(id);
  }

  if (status === "completed") {
    await completeMakeupForLesson(id);
  }

  await syncLessonWithGoogle("upsert", id);
}

export async function scheduleMakeupLesson(makeupId: string, input: LessonInput) {
  const { data: makeup, error: makeupError } = await supabase
    .from("makeup_lessons")
    .select("makeup_lesson_id")
    .eq("id", makeupId)
    .single();

  if (makeupError) throw makeupError;

  const lessonInput = { ...input, status: "makeup" as const };
  const lessonId = makeup.makeup_lesson_id as string | null;
  const scheduledLessonId = lessonId ?? (await createLesson(lessonInput));

  if (lessonId) {
    await updateLesson(lessonId, lessonInput);
  }

  const { error } = await supabase
    .from("makeup_lessons")
    .update({
      makeup_lesson_id: scheduledLessonId,
      scheduled_date: input.start_time,
      status: "pending",
    })
    .eq("id", makeupId);

  if (error) throw error;

  return scheduledLessonId;
}

export async function syncLessonsWithGoogleCalendar(
  lessonIds: string[],
): Promise<GoogleLessonSyncResult> {
  return syncLessonsWithGoogle("upsert", lessonIds);
}

export async function deleteLesson(id: string) {
  await syncLessonWithGoogle("delete", id);

  const { error } = await supabase.from("lessons").delete().eq("id", id);

  if (error) throw error;
}

export async function createMonthlyInvoiceForStudent(student: Student, date = new Date()) {
  const invoiceDate = date instanceof Date ? date : new Date();
  const billingPeriod = formatBillingPeriod(invoiceDate);
  const dueDate = buildDueDate(invoiceDate, student.due_day);
  const amountOriginal = student.lesson_price * student.weekly_frequency * 4;

  const { data, error } = await supabase
    .from("invoices")
    .insert({
      student_id: student.id,
      billing_period: billingPeriod,
      amount_original: amountOriginal,
      status: "pending",
      due_date: dueDate,
      payment_method: student.payment_method,
    })
    .select("id")
    .single();

  if (error) throw error;

  return data.id as string;
}

export async function createRecurringInvoicesForStudent(
  student: RecurringInvoiceStudent,
  monthsAhead = 12,
  startDate = new Date(),
) {
  const invoices = buildRecurringInvoiceInputs(student, monthsAhead, startDate);

  if (invoices.length === 0) return 0;

  const { data, error } = await supabase
    .from("invoices")
    .upsert(invoices, {
      onConflict: "student_id,billing_period",
      ignoreDuplicates: true,
    })
    .select("id");

  if (error) throw error;

  return data?.length ?? 0;
}

export async function createInvoicePayment(input: PaymentInput) {
  const { data, error } = await supabase.from("payments").insert(input).select("id").single();

  if (error) throw error;

  return data.id as string;
}

async function listStudentLessons(studentId: string) {
  const { data, error } = await supabase
    .from("lessons")
    .select(
      "id, student_id, start_time, end_time, duration_minutes, status, meet_link, google_calendar_event_id, google_calendar_id, google_calendar_synced_at, google_calendar_sync_error, notes",
    )
    .eq("student_id", studentId)
    .order("start_time", { ascending: true });

  if (error) throw error;

  return (data ?? []) as Lesson[];
}

async function listStudentInvoices(studentId: string) {
  const { data, error } = await supabase
    .from("invoices")
    .select("*")
    .eq("student_id", studentId)
    .order("due_date", { ascending: false });

  if (error) throw error;

  return (data ?? []) as Invoice[];
}

async function listInvoicePayments(invoiceIds: string[]) {
  const { data, error } = await supabase
    .from("payments")
    .select("*")
    .in("invoice_id", invoiceIds)
    .order("payment_date", { ascending: false });

  if (error) throw error;

  return (data ?? []) as Payment[];
}

async function listStudentMakeups(studentId: string) {
  const { data, error } = await supabase
    .from("makeup_lessons")
    .select(
      "id, student_id, original_lesson_id, makeup_lesson_id, original_date, scheduled_date, status, reason",
    )
    .eq("student_id", studentId)
    .order("original_date", { ascending: false });

  if (error) throw error;

  return (data ?? []) as MakeupLesson[];
}

async function createPendingMakeupForLesson(lessonId: string) {
  const { data: existing, error: existingError } = await supabase
    .from("makeup_lessons")
    .select("id")
    .eq("original_lesson_id", lessonId)
    .maybeSingle();

  if (existingError) throw existingError;
  if (existing) return existing.id as string;

  const { data: lesson, error: lessonError } = await supabase
    .from("lessons")
    .select("id, student_id, start_time")
    .eq("id", lessonId)
    .single();

  if (lessonError) throw lessonError;

  const { data, error } = await supabase
    .from("makeup_lessons")
    .insert({
      student_id: lesson.student_id,
      original_lesson_id: lesson.id,
      original_date: lesson.start_time,
      status: "pending",
      reason: "Falta marcada na agenda",
    })
    .select("id")
    .single();

  if (error) throw error;

  return data.id as string;
}

async function completeMakeupForLesson(lessonId: string) {
  const { error } = await supabase
    .from("makeup_lessons")
    .update({ status: "completed" })
    .eq("makeup_lesson_id", lessonId)
    .neq("status", "canceled");

  if (error) throw error;
}

async function listStudentMaterials(studentId: string) {
  const { data, error } = await supabase
    .from("student_materials")
    .select(
      "material_id, materials(id, title, description, category, type, tags, size_bytes, file_path, external_url)",
    )
    .eq("student_id", studentId);

  if (error) throw error;

  return (data ?? []) as StudentMaterialShare[];
}

function formatBillingPeriod(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function buildDueDate(date: Date, dueDay: number) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
  const safeDay = Math.min(dueDay, lastDayOfMonth);

  return `${year}-${String(month + 1).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

function buildRecurringInvoiceInputs(
  student: RecurringInvoiceStudent,
  monthsAhead: number,
  startDate: Date,
) {
  const firstDueDate = getNextDueDate(startDate, student.due_day);
  const amountOriginal = student.lesson_price * student.weekly_frequency * 4;

  return Array.from({ length: monthsAhead }, (_item, index) => {
    const invoiceDate = new Date(firstDueDate.getFullYear(), firstDueDate.getMonth() + index, 1);

    return {
      student_id: student.id,
      billing_period: formatBillingPeriod(invoiceDate),
      amount_original: amountOriginal,
      status: "pending" as const,
      due_date: buildDueDate(invoiceDate, student.due_day),
      payment_method: student.payment_method,
      notes: "Fatura recorrente gerada automaticamente.",
    };
  });
}

function getNextDueDate(startDate: Date, dueDay: number) {
  const currentMonthDueDate = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    Math.min(dueDay, new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0).getDate()),
  );
  const today = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());

  if (currentMonthDueDate >= today) return currentMonthDueDate;

  const nextMonthDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 1);
  return new Date(
    nextMonthDate.getFullYear(),
    nextMonthDate.getMonth(),
    Math.min(
      dueDay,
      new Date(nextMonthDate.getFullYear(), nextMonthDate.getMonth() + 1, 0).getDate(),
    ),
  );
}

// Cancels only what has not happened yet. Past lessons, payments and invoices already due stay
// untouched as history; overdue or partially paid invoices remain open as receivables.
async function cancelPendingStudentItems(studentId: string): Promise<StudentDeactivationResult> {
  const now = new Date();
  const today = `${formatBillingPeriod(now)}-${String(now.getDate()).padStart(2, "0")}`;

  const { data: lessons, error: lessonsError } = await supabase
    .from("lessons")
    .update({ status: "canceled" })
    .eq("student_id", studentId)
    .in("status", ["scheduled", "makeup"])
    .gte("start_time", now.toISOString())
    .select("id");

  if (lessonsError) throw lessonsError;

  const { data: makeups, error: makeupsError } = await supabase
    .from("makeup_lessons")
    .update({ status: "canceled" })
    .eq("student_id", studentId)
    .eq("status", "pending")
    .select("id");

  if (makeupsError) throw makeupsError;

  const { data: invoices, error: invoicesError } = await supabase
    .from("invoices")
    .update({ status: "canceled" })
    .eq("student_id", studentId)
    .eq("status", "pending")
    .eq("amount_paid", 0)
    .gte("due_date", today)
    .select("id");

  if (invoicesError) throw invoicesError;

  // Canceled lessons keep their rows; only the Google Calendar events are removed.
  const lessonIds = (lessons ?? []).map((lesson) => lesson.id as string);
  const { googleFailedCount } = await syncLessonsWithGoogle("delete", lessonIds);

  return {
    canceledLessonsCount: lessonIds.length,
    canceledMakeupsCount: makeups?.length ?? 0,
    canceledInvoicesCount: invoices?.length ?? 0,
    googleFailedCount,
  };
}

async function syncLessonWithGoogle(action: "upsert" | "delete", lessonId: string) {
  try {
    const result = await syncGoogleCalendarLesson(action, lessonId);
    return result?.synced ? "synced" : "skipped";
  } catch (error) {
    console.warn("Google Calendar sync failed", error);
    return "failed";
  }
}

async function syncLessonsWithGoogle(action: "upsert" | "delete", lessonIds: string[]) {
  let googleSyncedCount = 0;
  let googleSkippedCount = 0;
  let googleFailedCount = 0;

  const results = await mapWithConcurrency(lessonIds, googleSyncConcurrency, (lessonId) =>
    syncLessonWithGoogle(action, lessonId),
  );

  for (const result of results) {
    if (result === "synced") {
      googleSyncedCount += 1;
    } else if (result === "skipped") {
      googleSkippedCount += 1;
    } else {
      googleFailedCount += 1;
    }
  }

  return { googleSyncedCount, googleSkippedCount, googleFailedCount };
}

// Poucas chamadas simultaneas a Edge Function para nao estourar limites do Google.
const googleSyncConcurrency = 3;

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T) => Promise<R>,
) {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await mapper(items[index]!);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
