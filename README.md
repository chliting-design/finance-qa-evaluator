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
 Instructor page (index.html)         Netlify Functions                      OpenRouter
┌───────────────────────────┐        ┌────────────────────────────┐        ┌──────────────────────┐
│ schedule · roles · voice  │──────▶ │ evaluate.mjs (scores)      │──────▶ │ anthropic/           │
│ scores · session log      │◀────── │ suggest.mjs  (judge Qs)    │◀────── │   claude-opus-5.5    │
│ "incoming from judges"    │◀─poll─ │ relay.mjs    (now / queue) │        └──────────────────────┘
└───────────────────────────┘        │  keys: OPENROUTER_API_KEY  │
                                     │  codes: ACCESS_CODE,       │        ┌──────────────────────┐
 Judge page (judge.html)             │         JUDGE_CODE         │──────▶ │ Netlify Blobs        │
┌───────────────────────────┐        └────────────────────────────┘        │ (cached suggestions, │
│ follows "now presenting"  │──────▶   suggest / relay                     │  judge question queue│
│ 6 suggested Qs · Ask this │                                              └──────────────────────┘
└───────────────────────────┘
```

- **Two static pages plus four small serverless functions.** No framework, no database server;
  the only persistent state is Netlify's built-in key-value store (Blobs), used for the judge panel
  and the uploaded slide text.
- **The API key never reaches the browser.** It lives in a Netlify environment variable and is read
  only by the functions.
- **Two access codes.** `ACCESS_CODE` protects the instructor page; `JUDGE_CODE` protects the judge
  panel. Each page asks once and remembers it. Strangers who find a URL cannot spend your credits.
- **Session log lives in the instructor's browser** (`localStorage`). It survives a page refresh but
  is private to that browser; export it after class.
- **Model is swappable** via the `MODEL` environment variable (any OpenRouter model id).

### The judge panel (`/judge`)

External judges open `https://<site>/judge?s=FI623-1` on their phones (link and code come from the
instructor; the page is not linked from the projector view and is marked `noindex`). The panel:

- follows whichever group the instructor has selected (or the judge can pick one and pause following);
- shows **six suggested questions** for that group, two for each judge persona — competing active fund
  manager, skeptical investor, valuation analyst — generated once per group and cached, so any number
  of judges can open it for the cost of one model call; **Regenerate** fetches a fresh set;
- lets a judge tap **Ask this**, or type their own question and **Send**. The question appears within
  three seconds in an *Incoming from judges* tray on the instructor's screen; one tap on **Use** drops
  it into the Question box with the role already set to *External judge*, so the instructor only has
  to capture the response.

Judges' questions are never scored. Without a deck, suggestions are thematic (valuation, risk,
portfolio construction, what breaks the thesis) rather than news-driven, because the model has no live
market data. With a deck uploaded (next section) they target the group's actual claims.

### Slide decks

The instructor can upload each group's deck — PDF or PowerPoint (.pptx) — from the *Slide decks*
panel on the instructor page, before or during the session. The text is extracted **in the browser**
(bundled copies of pdf.js and JSZip in `public/vendor/`; nothing is sent to a third-party converter)
and stored with the site; the file itself never leaves the laptop. From then on, for that group:

- judge suggestions are regenerated against the deck — at least four of the six questions name a
  specific slide claim, number, assumption or omission;
- every evaluation includes the deck text, and the rubric tells the model that a question targeting a
  specific slide claim scores higher on A1, a response consistent with the group's own figures scores
  higher on B1/B2, and a response that contradicts the deck scores lower on B1.

Decks are capped at 24,000 characters of text (about 25 dense slides); longer decks are truncated from
the end. Image-only decks yield little text and are refused with a hint to export as a PDF with
selectable text. Adding a deck costs roughly one extra cent per evaluation at Opus 5.5 rates.

### Privacy notes for institutional review

- Only the question text, the response text, the group label, the context string and — if the
  instructor uploaded one — the text of the group's slide deck are sent to the model provider. The
  tool itself collects no student names, but title slides often carry them; strip them from decks
  before uploading if that matters for your institution's review.
- Uploaded deck text is stored in the site's Netlify Blobs store under the instructor's account and
  can be removed from the *Slide decks* panel at any time.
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
   Build settings are read from `netlify.toml` (publish `public/`, functions `netlify/functions/`,
   build command `npm ci`, which installs the one dependency the judge panel needs). Accept the defaults.
3. **Site configuration → Environment variables** → add:
   - `OPENROUTER_API_KEY` = your key (required)
   - `ACCESS_CODE` = any passphrase for the instructor page (recommended)
   - `JUDGE_CODE` = a different passphrase for the judge panel (recommended)
   - `MODEL` (optional; defaults to `anthropic/claude-opus-5.5` — set to `anthropic/claude-haiku-4.5`
     for the cheaper model), `MAX_TOKENS` (default 2000), `TEMPERATURE` (default 0.2),
     `REASONING_EFFORT` (evaluations; default `none` — Claude Opus's internal reasoning is off for
     the live grading call, which is faster and cheaper) and `SUGGEST_REASONING_EFFORT` (judge
     suggestions; default `low` — they are generated once per group and cached, so a few seconds of
     careful deck reading are worth it). Values `none`/`minimal`/`low`/`medium`/`high`/`default`.
     The call retries with a larger budget if a reply ever comes back empty.
4. **Deploys → Trigger deploy → Deploy site** so the functions pick up the variables.
   Your evaluator is live at `https://<site-name>.netlify.app/`, the judge panel at `/judge`.

> Deploy from GitHub rather than by drag-and-drop: the judge-panel functions depend on
> `@netlify/blobs`, which is installed during the build. A drag-and-drop upload skips the build,
> so the evaluator would work but the judge panel would not.

### 3. Customise for your class
Open `public/config.js` — it is shared by the instructor and judge pages, and everything
class-specific lives there (the grading prompt itself is at the top of `index.html`'s script):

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
const JUDGE_PERSONAS = [ { id, label, brief }, ... ];                       // personas for suggested judge questions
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
   *Now presenting* card: tickers, Risk Officer group, Prospective Client group. Before the session,
   send the judges the panel link (bottom of the page, *copy link*) and the judge code, and upload
   each group's deck in the *Slide decks* panel (the card shows "Deck on file" when one is loaded).
3. Tap who is asking. Judges go first, so *External judge* is the default; switch to *Risk Officer*
   or *Prospective Client* when the peer groups take over. The choice stays until you change it.
   When a judge taps **Ask this** on their phone, the question appears in the *Incoming from judges*
   tray — tap **Use** and it fills the Question box (role set to judge automatically).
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
public/index.html              instructor page (UI, evaluation flow, session log, default prompt)
public/judge.html              judge panel (suggested questions, Ask this / Send)
public/config.js               course, sections, schedule, roles, judge personas — edit per class
netlify/functions/evaluate.mjs scores an exchange via OpenRouter
netlify/functions/suggest.mjs  generates and caches judge questions per group
netlify/functions/relay.mjs    "now presenting" + judge question queue (Netlify Blobs)
netlify/functions/slides.mjs   stores extracted slide-deck text per group (Netlify Blobs)
public/vendor/                 pdf.js and JSZip, used in the browser to extract deck text
netlify/functions/_shared.mjs  auth, storage and the OpenRouter call (with reasoning-model safety nets)
netlify.toml                   Netlify build/redirect config
prompts/                       all prompts as standalone Markdown (FI 623 role-aware prompt first)
docs/PRD.md                    original product requirements document
legacy/claude-ai-widget.html   first prototype; runs only inside Claude.ai's widget sandbox
.env.example                   environment variables for local dev
```

## Roadmap

- Per-criterion sub-scores (A1/A2/B1/B2/B3) with cited evidence
- Instructor-uploaded rubric instead of the fixed one
- Server-side session storage so a log can be reopened from another device

## License

MIT — see [LICENSE](LICENSE). If you use this in your own course, a citation or a note would be
appreciated:

> Chiu, L.-T. (2026). *Finance Q&A Evaluator: an AI external judge for classroom presentations.*
> Bentley University. https://github.com/chliting-design/finance-qa-evaluator
