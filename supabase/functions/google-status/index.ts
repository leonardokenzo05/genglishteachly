import {
  createAdminClient,
  getAuthedUser,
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
    const { data, error } = await admin
      .from("google_connections")
      .select("google_account_email, connected_at, updated_at")
      .eq("teacher_id", user.id)
      .maybeSingle();

    if (error) throw error;

    return jsonResponse({
      connected: Boolean(data),
      email: data?.google_account_email ?? null,
      connectedAt: data?.connected_at ?? null,
      updatedAt: data?.updated_at ?? null,
    });
  } catch (error) {
    const status = error instanceof ResponseError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Unexpected error.";
    return jsonResponse({ error: message }, { status });
  }
});
