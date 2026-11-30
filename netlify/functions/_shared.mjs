// Shared helpers for all functions (evaluate, suggest, relay, slides).
// Not a function itself (leading underscore = ignored by Netlify).
import { getStore } from "@netlify/blobs";

export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
// Any OpenRouter model id works; override with the MODEL env var.
// Cheaper alternative with the same prompts: "anthropic/claude-haiku-4.5".
export const DEFAULT_MODEL = "anthropic/claude-opus-5.5";

export const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

// Who may call what. Two independent codes:
//   ACCESS_CODE — instructor (evaluate page)
//   JUDGE_CODE  — judges (judge page)
// An unset code means that side is open. The instructor code is always
// accepted for judge-level actions, so the instructor can preview the panel.
export function auth(req, level /* "judge" | "instructor" */) {
  const instr = process.env.ACCESS_CODE || "";
  const judge = process.env.JUDGE_CODE || "";
  const hi = req.headers.get("x-access-code") || "";
  const hj = req.headers.get("x-judge-code") || "";
  const instrOk = !instr || hi === instr;
  if (level === "instructor") return instrOk;
  const judgeOk = !judge || hj === judge;
  // The instructor page may do judge-level things (read the queue, preview
  // suggestions). With ACCESS_CODE set it proves itself with the code; with
  // ACCESS_CODE unset (instructor side open) it identifies itself by header.
  const instructorPage = instr ? hi === instr : req.headers.get("x-role") === "instructor";
  return judgeOk || instructorPage;
}

// Netlify Blobs store, with an in-memory stand-in for local tests
// (BLOBS_TEST_MEMORY=1). Keys are plain strings.
const mem = (globalThis.__fqaMem ||= new Map());
export function store() {
  if (process.env.BLOBS_TEST_MEMORY === "1") {
    return {
      async get(key, opts) {
        const v = mem.get(key);
        if (v === undefined) return null;
        return opts && opts.type === "json" ? JSON.parse(v) : v;
      },
      async setJSON(key, value) { mem.set(key, JSON.stringify(value)); },
      async delete(key) { mem.delete(key); },
    };
  }
  return getStore({ name: "fi623-judge-panel", consistency: "strong" });
}

export async function readJson(req) {
  try { return await req.json(); } catch { return null; }
}

export const safeId = (s) => String(s || "").replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 64);

// ---------------------------------------------------------------------------
// OpenRouter call with two safety nets for reasoning models (e.g. Claude Opus):
//  1. Reasoning effort is set per call. Defaults: evaluations "none" (live, in
//     front of the class — speed matters, the rubric already structures the
//     task); judge suggestions "low" (generated once per group and cached, so a
//     few extra seconds spent reading the deck are worth it). Override with the
//     REASONING_EFFORT (evaluations) and SUGGEST_REASONING_EFFORT (suggestions)
//     environment variables: none | minimal | low | medium | high | default.
//     If the model rejects the parameter, retry without it and a larger budget.
//  2. If the reply comes back empty because reasoning consumed max_tokens
//     (finish_reason "length"), retry once with triple the budget.
// ---------------------------------------------------------------------------
export function reasoningParam(envName, fallback) {
  const v = (process.env[envName] || fallback || "none").toLowerCase();
  if (v === "default" || v === "model") return undefined; // let the model decide
  return { effort: v };
}
function textOf(data) {
  const msg = data && data.choices && data.choices[0] && data.choices[0].message;
  if (!msg) return "";
  if (typeof msg.content === "string") return msg.content;
  if (Array.isArray(msg.content)) return msg.content.map((p) => (p && typeof p.text === "string" ? p.text : "")).join("");
  return "";
}
async function attempt(apiKey, body) {
  let res;
  try {
    res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        // Optional attribution headers OpenRouter uses for its leaderboard (ASCII only).
        "HTTP-Referer": process.env.URL || "https://github.com",
        "X-Title": "Finance QA Evaluator",
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw Object.assign(new Error(`Could not reach OpenRouter: ${err.message}`), { status: 502 });
  }
  let data;
  try { data = await res.json(); } catch { throw Object.assign(new Error("OpenRouter returned a non-JSON response."), { status: 502 }); }
  return { res, data };
}
export async function complete(apiKey, base, { reasoning = reasoningParam("REASONING_EFFORT", "none") } = {}) {
  let body = reasoning ? { ...base, reasoning } : { ...base };
  let { res, data } = await attempt(apiKey, body);
  const errMsg = () => (data && data.error && data.error.message) || "";

  if (!res.ok && res.status === 400 && reasoning && /reason|effort|thinking/i.test(errMsg())) {
    body = { ...base, max_tokens: Math.max(base.max_tokens * 3, 6000) };
    ({ res, data } = await attempt(apiKey, body));
  }
  if (!res.ok) throw Object.assign(new Error(errMsg() || `Upstream error ${res.status}`), { status: res.status });

  let text = textOf(data);
  const finish = data.choices && data.choices[0] && data.choices[0].finish_reason;
  if (!text && finish === "length") {
    body = { ...body, max_tokens: (body.max_tokens || base.max_tokens) * 3 };
    ({ res, data } = await attempt(apiKey, body));
    if (!res.ok) throw Object.assign(new Error(errMsg() || `Upstream error ${res.status}`), { status: res.status });
    text = textOf(data);
  }
  if (!text) {
    const u = (data && data.usage) || {};
    const rt = u.completion_tokens_details && u.completion_tokens_details.reasoning_tokens;
    throw Object.assign(new Error(
      `Model returned an empty response (finish_reason: ${(data.choices && data.choices[0] && data.choices[0].finish_reason) || "?"}; ` +
      `completion tokens ${u.completion_tokens ?? "?"}${rt !== undefined ? ", of which reasoning " + rt : ""}). ` +
      `Try raising MAX_TOKENS or setting REASONING_EFFORT=none in Netlify.`), { status: 502 });
  }
  return { text, model: data.model, usage: data.usage };
}

// Convenience wrapper used by suggest.mjs (judge questions: low reasoning by default).
export async function callModel(prompt, { maxTokens = 4000, temperature = 0.7, reasoning = reasoningParam("SUGGEST_REASONING_EFFORT", "low") } = {}) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw Object.assign(new Error("OPENROUTER_API_KEY is not configured."), { status: 500 });
  const model = process.env.MODEL || DEFAULT_MODEL;
  const r = await complete(apiKey, { model, max_tokens: maxTokens, temperature, messages: [{ role: "user", content: prompt }] }, { reasoning });
  return { text: r.text, model: r.model || model };
}
