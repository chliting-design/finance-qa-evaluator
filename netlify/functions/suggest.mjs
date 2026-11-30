// netlify/functions/suggest.mjs
//
// Suggested questions for external judges, two per persona, for one presenting
// group. Results are cached per section+group so several judges opening the
// panel cost one model call; `fresh: true` regenerates.
//
//   POST /.netlify/functions/suggest
//   headers: X-Judge-Code (or X-Access-Code)
//   { section, group, tickers, ctx?, personas: [{id,label,brief}], fresh? }
//   → { questions: [{ id, persona, personaLabel, text }], model, cached, generatedAt }

import { json, auth, store, readJson, safeId, callModel } from "./_shared.mjs";

function buildPrompt({ section, group, tickers, ctx, personas, deck }) {
  const personaBlock = personas.map((p, i) => `${i + 1}. ${p.id} — ${p.label}: ${p.brief}`).join("\n");
  const labels = personas.map((p) => `${p.id}_1:[question]\n${p.id}_2:[question]`).join("\n");
  const deckBlock = deck
    ? `The group's slide deck (text extracted from "${deck.filename}", ${deck.pages || "?"} pages${deck.truncated ? ", truncated" : ""}):
<<<DECK
${deck.text}
DECK>>>

Base at least four of the six questions on SPECIFIC claims, numbers, assumptions or omissions in this deck — name the slide or quote the claim briefly so the judge can point to it. The remaining questions may test what the deck leaves out.`
    : `No slide deck is available for this group; base the questions on the two companies and on what a strong two-stock pitch must defend.`;
  return `You are helping external judges at a graduate Investments course (FI 623) prepare questions for a student stock-pitch presentation.

Section: ${section} | Presenting: ${group} | Two-stock pitch: ${tickers}
Context from the instructor: ${ctx || "none"}

${deckBlock}

Write TWO sharp, specific questions for EACH of the following judge personas. Each question must be answerable by a graduate student who has done the work, must refer to these two companies specifically (sector dynamics, business model, balance sheet, how the two names interact in a portfolio), and must NOT depend on knowing this week's price or news. One sentence each, no preamble, no numbering inside the question text.

Personas:
${personaBlock}

Output STRICTLY in this format with these exact labels and nothing else:
${labels}`;
}

function parse(text, personas) {
  const out = [];
  for (const p of personas) {
    for (const n of [1, 2]) {
      const m = text.match(new RegExp("^[ \\t]*" + p.id + "_" + n + "[ \\t]*:[ \\t]*(.+)$", "mi"));
      if (m) out.push({ id: `${p.id}_${n}`, persona: p.id, personaLabel: p.label, text: m[1].trim().replace(/^\[+|\]+$/g, "").trim() });
    }
  }
  return out;
}

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });
  if (!auth(req, "judge")) return json(401, { error: "Judge access code required." });

  const body = await readJson(req);
  if (!body) return json(400, { error: "Request body must be JSON." });
  const section = String(body.section || "").slice(0, 40), group = String(body.group || "").slice(0, 40);
  const tickers = String(body.tickers || "").slice(0, 80), ctx = String(body.ctx || "").slice(0, 600);
  const personas = Array.isArray(body.personas) ? body.personas.slice(0, 6).map((p) => ({
    id: safeId(p.id).toUpperCase(), label: String(p.label || p.id).slice(0, 60), brief: String(p.brief || "").slice(0, 600),
  })) : [];
  if (!section || !group || !tickers || !personas.length) return json(400, { error: "section, group, tickers and personas are required." });

  const key = `suggest/${safeId(section)}/${safeId(group)}`;
  const db = store();
  if (!body.fresh) {
    const cached = await db.get(key, { type: "json" });
    if (cached && cached.questions && cached.questions.length) return json(200, { ...cached, cached: true });
  }

  const deck = await db.get(`slides/${safeId(section)}/${safeId(group)}`, { type: "json" });

  let result;
  try { result = await callModel(buildPrompt({ section, group, tickers, ctx, personas, deck }), { maxTokens: 1100 }); }
  catch (err) { return json(err.status || 502, { error: err.message }); }

  const questions = parse(result.text, personas);
  if (!questions.length) return json(502, { error: "Could not parse the model's suggestions.", raw: result.text.slice(0, 800) });

  const payload = {
    questions, model: result.model, generatedAt: new Date().toISOString(), section, group, tickers,
    deck: deck ? { filename: deck.filename, pages: deck.pages, uploadedAt: deck.uploadedAt } : null,
  };
  await db.setJSON(key, payload);
  return json(200, { ...payload, cached: false });
};
