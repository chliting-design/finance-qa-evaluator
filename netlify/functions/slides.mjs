// netlify/functions/slides.mjs
//
// Stores the extracted text of each presenting group's slide deck so that
// judge-question suggestions and evaluations can use it. Text is extracted in
// the instructor's browser (public/vendor/pdf.min.mjs, jszip.min.js); only
// text reaches this function — never the file itself.
//
//   GET    ?section=X                → { decks: { "<group>": {filename, pages, chars, uploadedAt} } }
//   GET    ?section=X&group=Y        → { deck: {...meta, text} }  or { deck: null }
//   POST   { section, group, filename, pages, text }   (instructor)  → { ok, meta }
//   DELETE ?section=X&group=Y                          (instructor)  → { ok }
//
// Saving or deleting a deck clears that group's cached judge suggestions so
// the next judge load regenerates them with the deck.

import { json, auth, store, readJson, safeId } from "./_shared.mjs";

export const MAX_SLIDE_CHARS = 24000;

const idxKey = (s) => `slides-index/${s}`;
const deckKey = (s, g) => `slides/${s}/${g}`;

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });
  const db = store();
  const url = new URL(req.url);

  if (req.method === "GET") {
    if (!auth(req, "judge")) return json(401, { error: "Access code required." });
    const section = safeId(url.searchParams.get("section"));
    if (!section) return json(400, { error: "section is required." });
    const group = safeId(url.searchParams.get("group"));
    if (group) {
      const deck = await db.get(deckKey(section, group), { type: "json" });
      return json(200, { deck: deck || null });
    }
    const idx = (await db.get(idxKey(section), { type: "json" })) || {};
    return json(200, { decks: idx });
  }

  if (!auth(req, "instructor")) return json(401, { error: "Instructor access code required." });

  // The index is keyed by the group's display name (what the pages use);
  // blob keys use the sanitised id.
  if (req.method === "DELETE") {
    const section = safeId(url.searchParams.get("section"));
    const groupName = String(url.searchParams.get("group") || "").slice(0, 40), group = safeId(groupName);
    if (!section || !group) return json(400, { error: "section and group are required." });
    await db.delete(deckKey(section, group));
    const idx = (await db.get(idxKey(section), { type: "json" })) || {};
    delete idx[groupName]; delete idx[group]; await db.setJSON(idxKey(section), idx);
    await db.delete(`suggest/${section}/${group}`);
    return json(200, { ok: true });
  }

  if (req.method !== "POST") return json(405, { error: "Method not allowed" });
  const body = await readJson(req);
  if (!body) return json(400, { error: "Request body must be JSON." });
  const section = safeId(body.section);
  const groupName = String(body.group || "").trim().slice(0, 40), group = safeId(groupName);
  const text = String(body.text || "").replace(/\s+\n/g, "\n").trim();
  if (!section || !group) return json(400, { error: "section and group are required." });
  if (text.length < 40) return json(400, { error: "Too little text was extracted from this file (is it all images?). Try exporting the deck as a PDF with selectable text." });

  const meta = {
    filename: String(body.filename || "deck").slice(0, 120),
    pages: Number(body.pages) || 0,
    chars: Math.min(text.length, MAX_SLIDE_CHARS),
    truncated: text.length > MAX_SLIDE_CHARS,
    uploadedAt: new Date().toISOString(),
  };
  await db.setJSON(deckKey(section, group), { ...meta, text: text.slice(0, MAX_SLIDE_CHARS) });
  const idx = (await db.get(idxKey(section), { type: "json" })) || {};
  idx[groupName] = meta; await db.setJSON(idxKey(section), idx);
  await db.delete(`suggest/${section}/${group}`);
  return json(200, { ok: true, meta });
};
