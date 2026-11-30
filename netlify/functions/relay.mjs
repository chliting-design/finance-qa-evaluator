// netlify/functions/relay.mjs
//
// Tiny message relay between the instructor page and the judge page, backed by
// Netlify Blobs. Two pieces of state per section:
//   now/<section>    — which group the instructor has selected
//   queue/<section>  — questions judges have sent, not yet used by the instructor
//
//   GET  /.netlify/functions/relay?section=FI623-1[&since=<ms>]
//        → { now, queue: [...items with ts > since], serverTime }
//   POST { action: "now",     section, group, tickers, time }        (instructor)
//   POST { action: "ask",     section, group, question, persona, personaLabel } (judge)
//   POST { action: "consume", section, id }                          (instructor)
//   POST { action: "clear",   section }                              (instructor)

import { json, auth, store, readJson, safeId } from "./_shared.mjs";

const MAX_QUEUE = 50, MAX_Q = 1000;

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });
  const db = store();

  if (req.method === "GET") {
    if (!auth(req, "judge")) return json(401, { error: "Access code required." });
    const url = new URL(req.url);
    const section = safeId(url.searchParams.get("section"));
    if (!section) return json(400, { error: "section is required." });
    const since = Number(url.searchParams.get("since")) || 0;
    const [now, queue] = await Promise.all([db.get(`now/${section}`, { type: "json" }), db.get(`queue/${section}`, { type: "json" })]);
    return json(200, { now: now || null, queue: (queue || []).filter((i) => i.ts > since), serverTime: Date.now() });
  }

  if (req.method !== "POST") return json(405, { error: "Method not allowed" });
  const body = await readJson(req);
  if (!body) return json(400, { error: "Request body must be JSON." });
  const section = safeId(body.section);
  if (!section) return json(400, { error: "section is required." });
  const action = String(body.action || "");

  if (action === "ask") {
    if (!auth(req, "judge")) return json(401, { error: "Judge access code required." });
    const question = String(body.question || "").trim().slice(0, MAX_Q);
    if (question.length < 5) return json(400, { error: "Question is too short." });
    const item = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ts: Date.now(),
      group: String(body.group || "").slice(0, 40), question,
      persona: safeId(body.persona).toUpperCase().slice(0, 40), personaLabel: String(body.personaLabel || "").slice(0, 60),
    };
    const queue = (await db.get(`queue/${section}`, { type: "json" })) || [];
    queue.push(item);
    await db.setJSON(`queue/${section}`, queue.slice(-MAX_QUEUE));
    return json(200, { ok: true, id: item.id, ts: item.ts });
  }

  if (!auth(req, "instructor")) return json(401, { error: "Instructor access code required." });

  if (action === "now") {
    const now = { group: String(body.group || "").slice(0, 40), tickers: String(body.tickers || "").slice(0, 80), time: String(body.time || "").slice(0, 40), ts: Date.now() };
    await db.setJSON(`now/${section}`, now);
    return json(200, { ok: true, now });
  }
  if (action === "consume") {
    const id = String(body.id || "");
    const queue = (await db.get(`queue/${section}`, { type: "json" })) || [];
    await db.setJSON(`queue/${section}`, queue.filter((i) => i.id !== id));
    return json(200, { ok: true });
  }
  if (action === "clear") {
    await db.setJSON(`queue/${section}`, []);
    return json(200, { ok: true });
  }
  return json(400, { error: "Unknown action." });
};
