// netlify/functions/evaluate.mjs
//
// Serverless proxy between the classroom page and OpenRouter.
// The OpenRouter API key lives ONLY here, in the OPENROUTER_API_KEY
// environment variable set in the Netlify dashboard. It is never sent
// to the browser.
//
// Request (from public/index.html):
//   POST /.netlify/functions/evaluate
//   { "prompt": "<fully rendered grading prompt>" }
//   Header (optional): X-Access-Code: <shared instructor code>
//
// Response:
//   200 { "text": "<model output>", "model": "...", "usage": {...} }
//   4xx/5xx { "error": "<message>" }
//
// Environment variables: OPENROUTER_API_KEY (required), ACCESS_CODE,
// MODEL, MAX_TOKENS (default 2000), TEMPERATURE (default 0.2),
// REASONING_EFFORT (default "none"; see _shared.mjs).

import { json, auth, readJson, complete, DEFAULT_MODEL } from "./_shared.mjs";

const MAX_PROMPT_CHARS = 80000; // room for an extracted slide deck

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Methods": "POST" } });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return json(500, {
      error: "OPENROUTER_API_KEY is not configured. Add it under Site configuration -> Environment variables in Netlify, then redeploy.",
    });
  }
  if (!auth(req, "instructor")) return json(401, { error: "Instructor access code required." });

  const payload = await readJson(req);
  if (!payload) return json(400, { error: "Request body must be JSON." });
  const prompt = typeof payload.prompt === "string" ? payload.prompt.trim() : "";
  if (!prompt) return json(400, { error: "Missing 'prompt'." });
  if (prompt.length > MAX_PROMPT_CHARS) return json(413, { error: `Prompt too long (max ${MAX_PROMPT_CHARS} characters).` });

  const model = process.env.MODEL || DEFAULT_MODEL;
  const maxTokens = Number(process.env.MAX_TOKENS) || 2000;
  const temperature = process.env.TEMPERATURE !== undefined ? Number(process.env.TEMPERATURE) : 0.2;

  try {
    const r = await complete(apiKey, { model, max_tokens: maxTokens, temperature, messages: [{ role: "user", content: prompt }] });
    return json(200, { text: r.text, model: r.model || model, usage: r.usage || null });
  } catch (err) {
    return json(err.status || 502, { error: err.message });
  }
};
