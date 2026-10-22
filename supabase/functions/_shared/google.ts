import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export type AdminClient = ReturnType<typeof createAdminClient>;

export type GoogleConnection = {
  teacher_id: string;
  google_account_email: string | null;
  access_token: string;
  refresh_token: string;
  scope: string | null;
  token_type: string | null;
  expires_at: string;
};

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  id_token?: string;
};

export function createAdminClient() {
  return createClient(getEnv("SUPABASE_URL"), getEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function getEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getOptionalEnv(name: string) {
  return Deno.env.get(name) || null;
}

export function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders,
      ...(init.headers ?? {}),
    },
  });
}

export function htmlResponse(body: string, init: ResponseInit = {}) {
  return new Response(body, {
    ...init,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...corsHeaders,
      ...(init.headers ?? {}),
    },
  });
}

export function redirectResponse(location: string) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      ...corsHeaders,
    },
  });
}

export function optionsResponse() {
  return new Response("ok", { headers: corsHeaders });
}

export async function getAuthedUser(req: Request, admin: AdminClient) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    throw new ResponseError("Missing authorization token.", 401);
  }

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) {
    throw new ResponseError("Invalid authorization token.", 401);
  }

  return data.user;
}

export function getRedirectUri() {
  const configured = getOptionalEnv("GOOGLE_OAUTH_REDIRECT_URI");
  if (configured) return configured;

  const supabaseUrl = new URL(getEnv("SUPABASE_URL"));
  return `https://${supabaseUrl.hostname.replace(".supabase.co", ".functions.supabase.co")}/google-auth-callback`;
}

export function createGoogleAuthUrl(state: string) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", getEnv("GOOGLE_OAUTH_CLIENT_ID"));
  url.searchParams.set("redirect_uri", getRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set(
    "scope",
    ["openid", "email", "profile", "https://www.googleapis.com/auth/calendar.events"].join(" "),
  );
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeCodeForTokens(code: string) {
  const params = new URLSearchParams({
    code,
    client_id: getEnv("GOOGLE_OAUTH_CLIENT_ID"),
    client_secret: getEnv("GOOGLE_OAUTH_CLIENT_SECRET"),
    redirect_uri: getRedirectUri(),
    grant_type: "authorization_code",
  });

  return requestToken(params);
}

export async function refreshGoogleAccessToken(connection: GoogleConnection) {
  const params = new URLSearchParams({
    refresh_token: connection.refresh_token,
    client_id: getEnv("GOOGLE_OAUTH_CLIENT_ID"),
    client_secret: getEnv("GOOGLE_OAUTH_CLIENT_SECRET"),
    grant_type: "refresh_token",
  });

  return requestToken(params);
}

export async function getGoogleEmail(accessToken: string) {
  const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) return null;

  const payload = await response.json();
  return typeof payload.email === "string" ? payload.email : null;
}

export async function getConnectionWithFreshToken(admin: AdminClient, teacherId: string) {
  const { data, error } = await admin
    .from("google_connections")
    .select(
      "teacher_id, google_account_email, access_token, refresh_token, scope, token_type, expires_at",
    )
    .eq("teacher_id", teacherId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const connection = data as GoogleConnection;
  const expiresAt = new Date(connection.expires_at).getTime();
  if (expiresAt > Date.now() + 60_000) return connection;

  const token = await refreshGoogleAccessToken(connection);
  const nextConnection = {
    ...connection,
    access_token: token.access_token,
    refresh_token: token.refresh_token ?? connection.refresh_token,
    scope: token.scope ?? connection.scope,
    token_type: token.token_type ?? connection.token_type,
    expires_at: new Date(Date.now() + token.expires_in * 1000).toISOString(),
  };

  const { error: updateError } = await admin
    .from("google_connections")
    .update({
      access_token: nextConnection.access_token,
      refresh_token: nextConnection.refresh_token,
      scope: nextConnection.scope,
      token_type: nextConnection.token_type,
      expires_at: nextConnection.expires_at,
    })
    .eq("teacher_id", teacherId);

  if (updateError) throw updateError;

  return nextConnection;
}

export async function googleJson<T>(url: string, init: RequestInit, accessToken: string) {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Google API error ${response.status}: ${details}`);
  }

  if (response.status === 204) return null as T;
  return (await response.json()) as T;
}

export function getMeetLink(event: Record<string, unknown>) {
  if (typeof event.hangoutLink === "string") return event.hangoutLink;

  const conferenceData = event.conferenceData as Record<string, unknown> | undefined;
  const entryPoints = conferenceData?.entryPoints;
  if (!Array.isArray(entryPoints)) return null;

  const video = entryPoints.find((entry) => {
    return (
      typeof entry === "object" &&
      entry !== null &&
      (entry as Record<string, unknown>).entryPointType === "video"
    );
  }) as Record<string, unknown> | undefined;

  return typeof video?.uri === "string" ? video.uri : null;
}

// Fails closed: without GOOGLE_OAUTH_ALLOWED_RETURN_ORIGINS no return URL is accepted,
// so the OAuth callback can never be turned into an open redirect.
export function isAllowedReturnTo(returnTo: string) {
  const allowed = getOptionalEnv("GOOGLE_OAUTH_ALLOWED_RETURN_ORIGINS")
    ?.split(",")
    .map((origin) => normalizeOrigin(origin.trim()))
    .filter((origin): origin is string => Boolean(origin));

  if (!allowed?.length) return false;

  try {
    return allowed.includes(new URL(returnTo).origin);
  } catch {
    return false;
  }
}

// Tolerates entries typed as full URLs ("https://site.com/"), keeping only the origin.
function normalizeOrigin(value: string) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function withSearchParams(location: string, params: Record<string, string>) {
  const url = new URL(location);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

export function errorStatusAndMessage(error: unknown) {
  if (error instanceof ResponseError) {
    return { status: error.status, message: error.message };
  }

  // Internal details (database, Google API) stay in the function logs only.
  console.error(error);
  return { status: 500, message: "Erro inesperado. Tente novamente." };
}

export class ResponseError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function requestToken(params: URLSearchParams) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Google token error ${response.status}: ${details}`);
  }

  return (await response.json()) as TokenResponse;
}
