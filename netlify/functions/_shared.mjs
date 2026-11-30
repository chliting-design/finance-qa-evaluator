// Shared helpers for the judge-panel functions (suggest.mjs, relay.mjs).
// Not a function itself (leading underscore = ignored by Netlify).
import { getStore } from "@netlify/blobs";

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
  return judgeOk || (instr && hi === instr);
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

export async function callModel(prompt, { maxTokens = 900, temperature = 0.7 } = {}) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw Object.assign(new Error("OPENROUTER_API_KEY is not configured."), { status: 500 });
  const model = process.env.MODEL || "anthropic/claude-opus-5.5";
  let res;
  try {
    res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.URL || "https://github.com",
        "X-Title": "Finance Q&A Evaluator — judge panel",
      },
      body: JSON.stringify({ model, max_tokens: maxTokens, temperature, messages: [{ role: "user", content: prompt }] }),
    });
  } catch (err) {
    throw Object.assign(new Error("Could not reach OpenRouter: " + err.message), { status: 502 });
  }
  let data; try { data = await res.json(); } catch { throw Object.assign(new Error("OpenRouter returned a non-JSON response."), { status: 502 }); }
  if (!res.ok) throw Object.assign(new Error((data && data.error && data.error.message) || `Upstream error ${res.status}`), { status: res.status });
  const text = data?.choices?.[0]?.message?.content || "";
  if (!text) throw Object.assign(new Error("Model returned an empty response."), { status: 502 });
  return { text, model: data.model || model };
}
