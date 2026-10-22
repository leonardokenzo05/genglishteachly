import {
  createAdminClient,
  errorStatusAndMessage,
  exchangeCodeForTokens,
  getAuthedUser,
  getGoogleEmail,
  jsonResponse,
  optionsResponse,
  ResponseError,
} from "../_shared/google.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return optionsResponse();

  try {
    if (req.method !== "POST") throw new ResponseError("Method not allowed.", 405);

    const admin = createAdminClient();
    const user = await getAuthedUser(req, admin);
    const body = await req.json().catch(() => ({}));
    const code = typeof body.code === "string" ? body.code : null;
    const state = typeof body.state === "string" ? body.state : null;

    if (!code || !state) throw new ResponseError("Parametro OAuth ausente.", 400);

    // Consume the state up front (single use) and only if it was started by this teacher.
    const { data: stateRow, error: stateError } = await admin
      .from("google_oauth_states")
      .delete()
      .eq("state", state)
      .eq("teacher_id", user.id)
      .select("teacher_id, expires_at")
      .maybeSingle();

    if (stateError) throw stateError;
    if (!stateRow || new Date(stateRow.expires_at).getTime() < Date.now()) {
      throw new ResponseError("Autorizacao expirada. Tente conectar de novo.", 400);
    }

    const tokens = await exchangeCodeForTokens(code);
    if (!tokens.refresh_token) {
      throw new ResponseError(
        "O Google nao retornou refresh_token. Revogue o acesso e tente conectar de novo.",
        400,
      );
    }

    const email = await getGoogleEmail(tokens.access_token);
    const { error: upsertError } = await admin.from("google_connections").upsert({
      teacher_id: user.id,
      google_account_email: email,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      scope: tokens.scope ?? null,
      token_type: tokens.token_type ?? null,
      expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      connected_at: new Date().toISOString(),
    });

    if (upsertError) throw upsertError;

    return jsonResponse({ connected: true, email });
  } catch (error) {
    const { status, message } = errorStatusAndMessage(error);
    return jsonResponse({ error: message }, { status });
  }
});
