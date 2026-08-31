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
    const { error } = await admin.from("google_connections").delete().eq("teacher_id", user.id);

    if (error) throw error;

    return jsonResponse({ disconnected: true });
  } catch (error) {
    const status = error instanceof ResponseError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Unexpected error.";
    return jsonResponse({ error: message }, { status });
  }
});
