import {
  createAdminClient,
  getAuthedUser,
  errorStatusAndMessage,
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
    const { status, message } = errorStatusAndMessage(error);
    return jsonResponse({ error: message }, { status });
  }
});
