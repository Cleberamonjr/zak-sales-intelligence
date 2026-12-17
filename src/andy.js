// No catalog, shopper data or payment credentials are exposed by this switch.
const key = "ladoa";
async function current(db) {
  const table = await db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='andy_switch'",
    )
    .first();
  if (!table) return { enabled: false, version: 0 };
  const row = await db
    .prepare("SELECT enabled,version FROM andy_switch WHERE company=?")
    .bind(key)
    .first();
  return { enabled: row?.enabled === 1, version: row?.version ?? 0 };
}
export async function publicAndy(request, env) {
  const headers = {
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
    "x-content-type-options": "nosniff",
  };
  if (request.method !== "GET")
    return new Response(null, { status: 405, headers });
  try {
    const { enabled } = await current(env.DB);
    return Response.json({ enabled }, { headers });
  } catch {
    return Response.json({ enabled: false }, { status: 503, headers });
  }
}
// Called exclusively behind ZENK's existing admin authentication.
export async function manageAndy(request, env) {
  const send = (data, status = 200) =>
    Response.json(data, { status, headers: { "cache-control": "no-store" } });
  if (new URL(request.url).searchParams.get("company") !== key)
    return send({ error: "Somente LADO A" }, 403);
  if (request.method === "GET") return send(await current(env.DB));
  if (request.method !== "POST") return send({ error: "Método inválido" }, 405);
  const b = await request.json().catch(() => null);
  if (
    typeof b?.enabled !== "boolean" ||
    !Number.isSafeInteger(b.version) ||
    b.version < 0
  )
    return send({ error: "Revise o estado da Andy." }, 400);
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS andy_switch(company TEXT PRIMARY KEY,enabled INTEGER NOT NULL DEFAULT 0,version INTEGER NOT NULL DEFAULT 0,changed_at TEXT)",
  ).run();
  await env.DB.prepare("INSERT OR IGNORE INTO andy_switch(company) VALUES (?)")
    .bind(key)
    .run();
  const result = await env.DB.prepare(
    "UPDATE andy_switch SET enabled=?,version=version+1,changed_at=datetime('now') WHERE company=? AND version=?",
  )
    .bind(Number(b.enabled), key, b.version)
    .run();
  if (result.meta.changes !== 1)
    return send(
      { error: "Outro administrador alterou a Andy. Atualize a página." },
      409,
    );
  return send(await current(env.DB));
}
