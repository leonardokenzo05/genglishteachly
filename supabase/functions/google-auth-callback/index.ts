import {
  createAdminClient,
  exchangeCodeForTokens,
  getGoogleEmail,
  htmlResponse,
  redirectResponse,
} from "../_shared/google.ts";

Deno.serve(async (req) => {
  const admin = createAdminClient();
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return htmlResponse(renderPage("Google nao foi conectado", oauthError), { status: 400 });
  }

  if (!code || !state) {
    return htmlResponse(renderPage("Google nao foi conectado", "Parametro OAuth ausente."), {
      status: 400,
    });
  }

  const { data: stateRow, error: stateError } = await admin
    .from("google_oauth_states")
    .select("state, teacher_id, return_to, expires_at")
    .eq("state", state)
    .maybeSingle();

  if (stateError || !stateRow || new Date(stateRow.expires_at).getTime() < Date.now()) {
    return htmlResponse(renderPage("Google nao foi conectado", "Autorizacao expirada."), {
      status: 400,
    });
  }

  try {
    const tokens = await exchangeCodeForTokens(code);
    if (!tokens.refresh_token) {
      throw new Error(
        "O Google nao retornou refresh_token. Revogue o acesso e tente conectar de novo.",
      );
    }

    const email = await getGoogleEmail(tokens.access_token);
    const { error: upsertError } = await admin.from("google_connections").upsert({
      teacher_id: stateRow.teacher_id,
      google_account_email: email,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      scope: tokens.scope ?? null,
      token_type: tokens.token_type ?? null,
      expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      connected_at: new Date().toISOString(),
    });

    if (upsertError) throw upsertError;

    await admin.from("google_oauth_states").delete().eq("state", state);

    if (typeof stateRow.return_to === "string" && stateRow.return_to) {
      return redirectResponse(stateRow.return_to);
    }

    return htmlResponse(renderPage("Google conectado", "Voce ja pode voltar para o GenGlish."));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado.";
    return htmlResponse(renderPage("Google nao foi conectado", message), { status: 500 });
  }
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
