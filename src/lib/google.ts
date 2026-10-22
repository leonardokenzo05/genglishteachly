import { FunctionsHttpError } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";

export type GoogleConnectionStatus = {
  connected: boolean;
  email: string | null;
  connectedAt: string | null;
  updatedAt: string | null;
};

export async function getGoogleConnectionStatus() {
  const { data, error } = await supabase.functions.invoke<GoogleConnectionStatus>("google-status");
  if (error) throw await toReadableError(error);
  return data ?? { connected: false, email: null, connectedAt: null, updatedAt: null };
}

export async function connectGoogleCalendar() {
  const returnTo = `${window.location.origin}/settings`;
  const { data, error } = await supabase.functions.invoke<{ authUrl: string }>(
    "google-auth-start",
    {
      body: { returnTo },
    },
  );

  if (error) throw await toReadableError(error);
  if (!data?.authUrl) throw new Error("Nao foi possivel iniciar a conexao com Google.");

  window.location.href = data.authUrl;
}

export async function completeGoogleConnection(code: string, state: string) {
  const { error } = await supabase.functions.invoke("google-auth-complete", {
    body: { code, state },
  });
  if (error) throw await toReadableError(error);
}

export async function disconnectGoogleCalendar() {
  const { error } = await supabase.functions.invoke("google-disconnect");
  if (error) throw await toReadableError(error);
}

export async function syncGoogleCalendarLesson(action: "upsert" | "delete", lessonId: string) {
  const { data, error } = await supabase.functions.invoke<{
    synced?: boolean;
    skipped?: boolean;
    meetLink?: string | null;
  }>("google-calendar-sync", {
    body: { action, lessonId },
  });

  if (error) throw await toReadableError(error);
  return data;
}

// supabase-js only says "Edge Function returned a non-2xx status code"; the useful
// message is in the JSON body our functions return as { error }.
async function toReadableError(error: Error) {
  if (error instanceof FunctionsHttpError && error.context instanceof Response) {
    const body = await error.context.json().catch(() => null);
    if (body && typeof body.error === "string") return new Error(body.error);
  }
  return error;
}
