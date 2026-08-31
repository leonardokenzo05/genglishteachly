import {
  createAdminClient,
  createGoogleAuthUrl,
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
    const returnTo =
      typeof body.returnTo === "string" && isAllowedReturnTo(body.returnTo) ? body.returnTo : null;
    const state = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error } = await admin.from("google_oauth_states").insert({
      state,
      teacher_id: user.id,
      return_to: returnTo,
      expires_at: expiresAt,
    });

    if (error) throw error;

    return jsonResponse({ authUrl: createGoogleAuthUrl(state) });
  } catch (error) {
    const status = error instanceof ResponseError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Unexpected error.";
    return jsonResponse({ error: message }, { status });
  }
});
