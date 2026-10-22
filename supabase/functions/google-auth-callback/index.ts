import {
  createAdminClient,
  htmlResponse,
  isAllowedReturnTo,
  redirectResponse,
  withSearchParams,
} from "../_shared/google.ts";

// This endpoint is public (Google redirects the browser here without a JWT), so it never
// exchanges the code itself. It only sends the code back to the app, where the signed-in
// teacher calls google-auth-complete. That function checks the state belongs to that same
// teacher, so a consent link started by someone else cannot attach a Google account to
// the wrong GenGlish account.
Deno.serve(async (req) => {
  const admin = createAdminClient();
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (!state) {
    return htmlResponse(renderPage("Google nao foi conectado", "Parametro OAuth ausente."), {
      status: 400,
    });
  }

  const { data: stateRow, error: stateError } = await admin
    .from("google_oauth_states")
    .select("state, return_to, expires_at")
    .eq("state", state)
    .maybeSingle();

  if (
    stateError ||
    !stateRow ||
    new Date(stateRow.expires_at).getTime() < Date.now() ||
    typeof stateRow.return_to !== "string" ||
    !isAllowedReturnTo(stateRow.return_to)
  ) {
    return htmlResponse(renderPage("Google nao foi conectado", "Autorizacao expirada."), {
      status: 400,
    });
  }

  if (oauthError || !code) {
    await admin.from("google_oauth_states").delete().eq("state", state);
    return redirectResponse(withSearchParams(stateRow.return_to, { google_error: "denied" }));
  }

  return redirectResponse(
    withSearchParams(stateRow.return_to, { google_code: code, google_state: state }),
  );
});

function renderPage(title: string, message: string) {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; min-height: 100vh; display: grid; place-items: center; color: #18181b; background: #fafafa; }
      main { max-width: 440px; padding: 32px; }
      h1 { font-size: 24px; margin: 0 0 8px; }
      p { color: #52525b; line-height: 1.5; }
    </style>
  </head>
  <body>
    <main>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(message)}</p>
    </main>
  </body>
</html>`;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return entities[char]!;
  });
}
