# Finance Q&A Evaluator

A real-time, AI-assisted "external judge" for classroom Q&A during student finance presentations.
While one group presents, other students ask questions; the instructor captures each question and
the presenters' response (by voice or typing), and the tool returns structured scores and feedback
within seconds. Every exchange is logged and exportable to Excel.

Built at Bentley University by Li-Ting Chiu with Claude ("vibe coding"). First classroom pilot:
FI 118 (Introduction to Finance), Spring 2026. The current build is configured for the **FI 623
Investments** final presentations (Fall 2026), where each group pitches a two-stock recommendation and
is questioned first by external judges, then by two peer groups playing assigned roles.

> **The AI is an advisor, not the grader.** Every score is shown to the instructor for review and
> can be overridden before it is saved. Final grades are always set by the instructor.

---

## What it does

| Step | Who | What happens |
|------|-----|--------------|
| 1 | Instructor | Picks the section and clicks the presenting group on the schedule strip. Tickers, the assigned **Risk Officer** group and **Prospective Client** group fill in automatically |
| 2 | Instructor | Taps who is asking: *External judge*, *Risk Officer · Group n*, *Prospective Client · Group n*, or *Other* |
| 3 | Questioner | Asks → instructor records or types the question |
| 4 | Presenting group | Responds → instructor records or types the response |
| 5 | Tool | Sends both, with the questioner's role brief, to the model. Returns `Q /10`, `A /10`, one-sentence feedback on each, plus a **stronger question in the same role** and a **model response**, each with a one-line *why* |
| 6 | Instructor | Adjusts scores if needed → **Save to log**. Exchange numbers count per presenting group |
| 7 | After class | **Copy for Excel** (tab-separated) or **Download CSV** — one row per exchange with section, group, tickers, role, asking group, texts, scores and feedback |

Judges' questions are **not graded** — the tool scores only the presenters' response to them.

### Rubric

- **Part A — Question (/10):** A1 relevance to *this* pitch & role fidelity (/5), A2 depth & critical thinking (/5)
- **Part B — Presenter response (/10):** B1 accuracy & financial knowledge (/3.5), B2 depth & elaboration — numbers, trade-offs, defends the recommendation (/3.5), B3 clarity & communication (/3)

Scores are returned to two decimal places so adjacent answers can be distinguished. The calibration is
graduate-level (roughly 20 % stricter than a senior-undergraduate baseline).

### Prompts

| File | Use |
|------|-----|
| [`prompts/fi623-graduate-roles.md`](prompts/fi623-graduate-roles.md) | **Current default.** Role-aware graduate prompt, the role briefs, and the encoded schedule |
| [`prompts/graduate-expert.md`](prompts/graduate-expert.md) | Generic graduate prompt without roles |
| [`prompts/undergrad-senior.md`](prompts/undergrad-senior.md) | Senior-undergraduate baseline (FI 118 pilot) |
| [`prompts/undergrad-entry.md`](prompts/undergrad-entry.md) | Entry-level undergraduate, more generous |
| [`prompts/slide-grading.md`](prompts/slide-grading.md) | Separate pre-class prompt for grading the slide decks themselves (100 points) |

The instructor can edit the live prompt in the UI ("Show grading prompt"); edits are saved in the
browser and can be reset to the default.

---

## Architecture

```
Browser (public/index.html)            Netlify Function                 OpenRouter
┌──────────────────────────┐   POST    ┌──────────────────────────┐    ┌───────────────────────┐
│ Web Speech API (voice)   │ ───────▶  │ netlify/functions/       │ ─▶ │ anthropic/            │
│ prompt template + rubric │  {prompt} │   evaluate.js            │    │   claude-opus-5.5     │
│ parse Q_TOTAL / A_TOTAL  │ ◀───────  │ holds OPENROUTER_API_KEY │ ◀─ │                       │
│ session log (localStorage)│  {text}  │ optional ACCESS_CODE     │    └───────────────────────┘
└──────────────────────────┘           └──────────────────────────┘
```

- **No build step, no framework, no database.** One HTML file plus one 100-line serverless function.
- **The API key never reaches the browser.** It lives in a Netlify environment variable and is read
  only by the function.
- **Optional access code.** Set `ACCESS_CODE` and the page asks for it once; the function rejects
  requests without it, so strangers who find the URL cannot spend your credits.
- **Session log lives in the browser** (`localStorage`). It survives a page refresh but is private
  to that browser; export it after class. Nothing is stored server-side.
- **Model is swappable** via the `MODEL` environment variable (any OpenRouter model id).

### Privacy notes for institutional review

- Only the question text, the response text, the group label, and the context string are sent to
  the model provider. No student names are collected by the tool.
- Voice transcription happens in the browser via the Web Speech API (Chrome/Edge); audio is handled
  by the browser's speech service, not by this application.
- Netlify function logs record request metadata; the prompt body is not logged by this code.
- OpenRouter's data-handling policy applies to the text sent to the model. For institutional
  deployment, an organisation-owned OpenRouter or Anthropic account would replace the personal key.

---

## Deploy your own (about 10 minutes)

### 1. Get an OpenRouter key
Create one at <https://openrouter.ai/keys> and add a few dollars of credit. The default model,
Claude Opus 5.5, costs about one cent per exchange at OpenRouter's current rates ($4 / $20 per
million input / output tokens); Claude Haiku 4.5 is roughly four times cheaper if you prefer.

### 2. Deploy to Netlify
1. Fork or clone this repository to your own GitHub account.
2. In Netlify: **Add new site → Import an existing project → GitHub** → pick the repo.
   Build settings are read from `netlify.toml` (publish `public/`, functions `netlify/functions/`).
   Leave the build command empty.
3. **Site configuration → Environment variables** → add:
   - `OPENROUTER_API_KEY` = your key (required)
   - `ACCESS_CODE` = any passphrase you choose (recommended)
   - `MODEL` (optional; defaults to `anthropic/claude-opus-5.5` — set to `anthropic/claude-haiku-4.5`
     for the cheaper model), `MAX_TOKENS`, `TEMPERATURE`
4. **Deploy.** Your evaluator is live at `https://<site-name>.netlify.app/`
   (the legacy path `/evaluator` also works).

### 3. Customise for your class
Open `public/index.html` and edit the `CONFIG` block at the top of the `<script>`. Everything
class-specific lives there:

```js
const COURSE = { code: "FI 623", title: "Investments", term: "Fall 2026" };

const SECTIONS = [
  { id: "FI623-1", label: "FI623-1", unit: "Group", judges: "External judges",
    when: "Tue Dec 1, 2026 · 11:00 AM–1:50 PM · 12-min pitch + 10-min Q&A",
    slots: [
      { time: "11:05–11:27 AM", group: "Group 1", tickers: "MSFT / AMZN", risk: "Group 3", client: "Group 7" },
      // one line per presenting group, in presentation order
    ] },
  // a second section, or delete this entry for a single-section class
];

const ROLES = { judge: {...}, risk: {...}, client: {...}, other: {...} };  // labels, hints, role briefs
const DEFAULT_PROMPT = `...`;                                               // the grading prompt
```

Keep student names out of this file if the repository is public — group labels and tickers are enough.
For a class without assigned questioner roles, leave only `judge` and `other` in `ROLES` (or rename
`other` to "Student") and delete the `risk`/`client` columns from the slots.

### Run locally
```bash
npm install -g netlify-cli
cp .env.example .env        # add your key
netlify dev                 # http://localhost:8888
```

---

## Using it in class

1. Open the site in **Chrome or Edge** (needed for voice input) on the classroom laptop. Allow the
   microphone when asked.
2. Pick the section (top right) and click the presenting group on the schedule strip. Check the
   *Now presenting* card: tickers, Risk Officer group, Prospective Client group.
3. Tap who is asking. Judges go first, so *External judge* is the default; switch to *Risk Officer*
   or *Prospective Client* when the peer groups take over. The choice stays until you change it.
4. Press **Record** under the question while it is asked; press **Stop**. Repeat under *Presenter
   response*. Or type. Fix the transcript if the mic misheard a ticker.
5. **Evaluate this exchange.** Scores and feedback appear in a few seconds. For a judge's question
   only the response is scored.
6. Read the "stronger question in this role" / "model response" aloud if useful.
7. Adjust a score if you disagree, then **Save to log**. The per-group exchange counter advances and
   the group's tile gets a ✓.
8. Use **Next ›** (or click the next tile) when the next group starts.
9. After the session: **Copy for Excel** or **Download CSV**. The log survives a page refresh, so
   you can export after the evening section too. **Clear** when both sections are exported.

Tips: the `×` on a log row removes a mistaken entry; **Skip** logs the exchange with blank scores;
**Discard** clears both boxes without logging. Editing the *Context* line for a group (e.g. adding the
stated thesis) is remembered for that group.

---

## Repository layout

```
public/index.html              the whole app (UI + logic + schedule/role config + default prompt)
netlify/functions/evaluate.js  serverless proxy; holds the API key
netlify.toml                   Netlify build/redirect config
prompts/                       all prompts as standalone Markdown (FI 623 role-aware prompt first)
docs/PRD.md                    original product requirements document
legacy/claude-ai-widget.html   first prototype; runs only inside Claude.ai's widget sandbox
.env.example                   environment variables for local dev
```

## Roadmap

- Instructor uploads the group's slides so the judge grades relevance against actual content
- Per-criterion sub-scores (A1/A2/B1/B2/B3) with cited evidence
- Instructor-uploaded rubric instead of the fixed one
- Server-side session storage so a log can be reopened from another device

## License

MIT — see [LICENSE](LICENSE). If you use this in your own course, a citation or a note would be
appreciated:

> Chiu, L.-T. (2026). *Finance Q&A Evaluator: an AI external judge for classroom presentations.*
> Bentley University. https://github.com/chliting-design/finance-qa-evaluator
