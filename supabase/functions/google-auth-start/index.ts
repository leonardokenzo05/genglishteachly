import {
  createAdminClient,
  createGoogleAuthUrl,
  errorStatusAndMessage,
  getAuthedUser,
  isAllowedReturnTo,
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

    // The callback hands the authorization code back to this URL, where the signed-in
    // teacher finishes the connection, so a valid return URL is mandatory.
    if (typeof body.returnTo !== "string" || !isAllowedReturnTo(body.returnTo)) {
      throw new ResponseError("URL de retorno nao permitida.", 400);
    }

    const state = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error } = await admin.from("google_oauth_states").insert({
      state,
      teacher_id: user.id,
      return_to: body.returnTo,
      expires_at: expiresAt,
    });

    if (error) throw error;

    // Housekeeping: drop this teacher's abandoned attempts.
    await admin
      .from("google_oauth_states")
      .delete()
      .eq("teacher_id", user.id)
      .lt("expires_at", new Date().toISOString());

    return jsonResponse({ authUrl: createGoogleAuthUrl(state) });
  } catch (error) {
    const { status, message } = errorStatusAndMessage(error);
    return jsonResponse({ error: message }, { status });
  }
});
