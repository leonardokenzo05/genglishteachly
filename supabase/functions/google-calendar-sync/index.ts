import {
  createAdminClient,
  getAuthedUser,
  getConnectionWithFreshToken,
  getMeetLink,
  googleJson,
  jsonResponse,
  optionsResponse,
  ResponseError,
} from "../_shared/google.ts";

type SyncAction = "upsert" | "delete";

type LessonRow = {
  id: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: string;
  meet_link: string | null;
  notes: string | null;
  google_calendar_event_id: string | null;
  google_calendar_id: string;
  students: {
    teacher_id: string;
    name: string;
    email: string | null;
    language: string;
    level: string;
    objective: string | null;
  };
};

type TeacherRow = {
  timezone: string;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse();

  let lessonId: string | null = null;
  let teacherId: string | null = null;
  let canRecordSyncError = false;

  try {
    if (req.method !== "POST") throw new ResponseError("Method not allowed.", 405);

    const admin = createAdminClient();
    const user = await getAuthedUser(req, admin);
    teacherId = user.id;
    const body = await req.json().catch(() => ({}));
    const action = body.action as SyncAction;
    lessonId = typeof body.lessonId === "string" ? body.lessonId : null;

    if (!lessonId || !["upsert", "delete"].includes(action)) {
      throw new ResponseError("Invalid sync payload.", 400);
    }

    const { data: lesson, error: lessonError } = await admin
      .from("lessons")
      .select(
        "id, start_time, end_time, duration_minutes, status, meet_link, notes, google_calendar_event_id, google_calendar_id, students!inner(teacher_id, name, email, language, level, objective)",
      )
      .eq("id", lessonId)
      .maybeSingle();

    if (lessonError) throw lessonError;
    if (!lesson) throw new ResponseError("Lesson not found.", 404);

    const lessonRow = lesson as LessonRow;
    if (lessonRow.students.teacher_id !== user.id) {
      throw new ResponseError("Lesson not found.", 404);
    }
    canRecordSyncError = true;

    const connection = await getConnectionWithFreshToken(admin, user.id);
    if (!connection) return jsonResponse({ skipped: true, reason: "google_not_connected" });

    if (action === "delete") {
      await deleteGoogleEvent(admin, lessonRow, connection.access_token);
      return jsonResponse({ synced: true });
    }

    const { data: teacher, error: teacherError } = await admin
      .from("teachers")
      .select("timezone")
      .eq("id", user.id)
      .single();

    if (teacherError) throw teacherError;

    const event = await upsertGoogleEvent(
      lessonRow,
      teacher as TeacherRow,
      connection.access_token,
    );
    const meetLink = getMeetLink(event) ?? lessonRow.meet_link;
    const eventId = typeof event.id === "string" ? event.id : lessonRow.google_calendar_event_id;

    const { error: updateError } = await admin
      .from("lessons")
      .update({
        google_calendar_event_id: eventId,
        google_calendar_id: "primary",
        meet_link: meetLink,
        google_calendar_synced_at: new Date().toISOString(),
        google_calendar_sync_error: null,
      })
      .eq("id", lessonRow.id);

    if (updateError) throw updateError;

    return jsonResponse({ synced: true, eventId, meetLink });
  } catch (error) {
    const admin = createAdminClient();
    const status = error instanceof ResponseError ? error.status : 500;
    const nextError = isInvalidGrantError(error)
      ? "Sua conexao com Google expirou ou foi revogada. Reconecte o Google Calendar em Configuracoes."
      : error;

    if (teacherId && isInvalidGrantError(error)) {
      await deleteGoogleConnection(admin, teacherId);
    }

    const message =
      lessonId && canRecordSyncError
        ? await recordGoogleSyncError(admin, lessonId, nextError)
        : getErrorMessage(nextError);
    return jsonResponse({ error: message }, { status });
  }
});

async function upsertGoogleEvent(lesson: LessonRow, teacher: TeacherRow, accessToken: string) {
  const payload = {
    summary: `Aula de ${lesson.students.language} - ${lesson.students.name}`,
    description: buildDescription(lesson),
    start: {
      dateTime: lesson.start_time,
      timeZone: teacher.timezone || "America/Sao_Paulo",
    },
    end: {
      dateTime: lesson.end_time,
      timeZone: teacher.timezone || "America/Sao_Paulo",
    },
    attendees: lesson.students.email ? [{ email: lesson.students.email }] : undefined,
    conferenceData: lesson.google_calendar_event_id
      ? undefined
      : {
          createRequest: {
            requestId: lesson.id,
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        },
  };

  const baseUrl = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
  const query = "?conferenceDataVersion=1&sendUpdates=all";

  if (lesson.google_calendar_event_id) {
    return googleJson<Record<string, unknown>>(
      `${baseUrl}/${encodeURIComponent(lesson.google_calendar_event_id)}${query}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      accessToken,
    );
  }

  return googleJson<Record<string, unknown>>(
    `${baseUrl}${query}`,
    { method: "POST", body: JSON.stringify(payload) },
    accessToken,
  );
}

async function recordGoogleSyncError(
  admin: ReturnType<typeof createAdminClient>,
  lessonId: string,
  error: unknown,
) {
  const message = getErrorMessage(error);

  await admin
    .from("lessons")
    .update({
      google_calendar_sync_error: message.slice(0, 1000),
      google_calendar_synced_at: new Date().toISOString(),
    })
    .eq("id", lessonId);

  return message;
}

async function deleteGoogleConnection(
  admin: ReturnType<typeof createAdminClient>,
  teacherId: string,
) {
  await admin.from("google_connections").delete().eq("teacher_id", teacherId);
}

async function deleteGoogleEvent(
  admin: ReturnType<typeof createAdminClient>,
  lesson: LessonRow,
  accessToken: string,
) {
  if (!lesson.google_calendar_event_id) return;

  await googleJson<null>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
      lesson.google_calendar_event_id,
    )}?sendUpdates=all`,
    { method: "DELETE" },
    accessToken,
  );

  const { error } = await admin
    .from("lessons")
    .update({
      google_calendar_event_id: null,
      meet_link: null,
      google_calendar_synced_at: new Date().toISOString(),
      google_calendar_sync_error: null,
    })
    .eq("id", lesson.id);

  if (error) throw error;
}

function buildDescription(lesson: LessonRow) {
  const lines = [
    lesson.students.objective ? `Objetivo: ${lesson.students.objective}` : null,
    `Nivel: ${lesson.students.level}`,
    lesson.notes ? `Observacoes: ${lesson.notes}` : null,
    "",
    "Criado pelo GenGlish.",
  ];

  return lines.filter((line) => line !== null).join("\n");
}

function isInvalidGrantError(error: unknown) {
  return getErrorMessage(error).includes('"error": "invalid_grant"');
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error || "Unexpected error.");
}
