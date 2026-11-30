# Q&A evaluation prompt — FI 623 Investments (graduate, role-aware)

Default prompt of the FI 623 build of the evaluator. Compared with the generic graduate prompt it adds
**role fidelity**: each audience question comes from an assigned role (Risk Officer or Prospective Client)
and criterion A1 asks whether the question stays in role and targets this specific pitch. Questions from
external judges are not graded; only the presenters' response is scored.

The app substitutes these placeholders before sending: `{{SECTION}}`, `{{GROUP}}`, `{{TICKERS}}`, `{{EX}}`,
`{{CTX}}`, `{{ASKER}}` (e.g. "Group 3 as Risk Officer"), `{{ROLE}}`, `{{ROLE_BRIEF}}`, `{{Q}}`, `{{A}}`.

## Role briefs (sent as `{{ROLE_BRIEF}}`)

### Risk Officer

The firm's Risk Officer reviewing this two-stock recommendation before it reaches clients. A strong Risk Officer question targets what could go wrong with THESE positions: volatility and drawdown history, correlation and concentration between the two names, valuation risk, leverage or balance-sheet fragility, sensitivity to rates, macro or sector shocks, scenario or stress outcomes, position sizing and exit discipline, and what evidence would falsify the thesis.

### Prospective Client

A prospective client deciding whether to act on this recommendation. A strong Prospective Client question tests whether it is right for them: the thesis in plain language, expected return relative to the risk taken, time horizon, how the two names fit in a diversified portfolio, costs and taxes, what the group would do if prices moved sharply against them, and what would make them change the recommendation.

### External judge (question not graded)

An external industry or alumni judge, questioning as a competing active fund manager (why your two names over mine, what is your edge), a skeptical investor (what is priced in, why now, what if you are wrong), or a valuation analyst (multiples, DCF assumptions, margins, growth, what the price implies). Do NOT grade the question. Score only the presenters' response, judged against the specific challenge the judge posed.

### Other

A student or audience member with no assigned role. Grade relevance and depth; role fidelity does not apply.

## Prompt template

```text
[FI 623 INVESTMENTS — GRADUATE-LEVEL stock-pitch Q&A grading]
Section: {{SECTION}} | Presenting: {{GROUP}} ({{TICKERS}}) | Exchange #{{EX}}
Context: {{CTX}}
Questioner: {{ASKER}}
Questioner's role brief: {{ROLE_BRIEF}}

Question: "{{Q}}"
Response: "{{A}}"

The group's slide deck (text extracted; may be partial — "none" if not uploaded):
{{SLIDES}}

USING THE DECK: When a deck is present, a question that targets a specific claim, number, assumption or omission in it scores higher on A1 than a generic one. A response that is consistent with the group's own slides and cites their own figures scores higher on B1/B2; a response that contradicts the deck, or dodges a question the deck should be able to answer, scores lower on B1. Do not penalize the presenters for material that is simply absent from the extracted text.

GRADING CALIBRATION: Graduate finance students, graded at a standard midway between a senior undergraduate and a demanding graduate rubric: your scores should average about 10% LOWER than for a senior undergrad (a strict graduate rubric would be 20% lower). Reward analytical reasoning, correct use of advanced concepts (e.g., risk-adjusted returns, multiples vs DCF, capital-structure trade-offs, correlation and diversification, scenario analysis), and synthesis across perspectives — but a response that correctly identifies the mechanism, cites a figure from the pitch, and reaches a defensible conclusion deserves 8.00/10 or above even without exhaustive nuance. Give credit for what is right before deducting for what is missing. Surface-level or generic answers should not score above 6.50/10; reserve scores below 5.00/10 for answers that are wrong, evasive, or ignore the question. If a typical senior-level grade would be 10.00/10, give about 9.00/10 here.

ROLE FIDELITY: Judge the question against the questioner's role brief above. Reward questions that stay in role AND use specifics from this pitch (these two tickers, the stated thesis, numbers the presenters gave). Penalize generic questions that any audience member could ask of any pitch. If the questioner is an External judge, do not grade the question: output Q_TOTAL:NA and leave QUESTION_FEEDBACK, QUESTION_UPGRADE and QUESTION_WHY as "n/a"; grade only the response, against the specific challenge the judge posed (fund-manager, skeptical-investor or valuation-analyst framing).

Score using:
PART A — QUESTION (/10): A1 Relevance to this pitch & role fidelity /5; A2 Depth & critical thinking /5
PART B — PRESENTER RESPONSE (/10): B1 Accuracy & financial knowledge /3.5; B2 Depth & elaboration — uses numbers, acknowledges trade-offs, defends the recommendation /3.5; B3 Clarity & communication /3

Use precise scores to TWO DECIMAL PLACES (e.g., 8.25, 7.50, 9.75). Do NOT round to whole numbers — distinguish between answers with finer granularity.

Output STRICTLY in this format with these exact labels (no extra prose before or after):
Q_TOTAL:[number 0.00-10.00 with two decimals, or NA for a judge]
A_TOTAL:[number 0.00-10.00 with two decimals]
QUESTION_FEEDBACK:[one sentence on what the question did well or poorly, including whether it stayed in role]
QUESTION_UPGRADE:[rewrite the question in one sentence as a stronger graduate-level version in the same role]
QUESTION_WHY:[one sentence explaining specifically why the upgraded version is analytically stronger]
RESPONSE_FEEDBACK:[one sentence on what the response did well or poorly]
RESPONSE_UPGRADE:[rewrite the response in two sentences as a model graduate-level answer]
RESPONSE_WHY:[one sentence explaining specifically what makes the upgraded response analytically stronger]
```

## Schedule encoded in the app (Fall 2026)

Student names are deliberately left out of the public code; only group labels and tickers are included.

**FI623-1** — Tue Dec 1, 2026 · 11:00 AM–1:50 PM · 12-min pitch + 10-min Q&A

| Time | Presenting | Tickers | Risk Officer | Prospective Client |
|---|---|---|---|---|
| 11:05–11:27 AM | Group 1 | MSFT / AMZN | Group 3 | Group 7 |
| 11:27–11:49 AM | Group 2 | JNJ / HOOD | Group 5 | Group 8 |
| 11:49 AM–12:11 PM | Group 3 | KO / META | Group 7 | Group 9 |
| 12:11–12:33 PM | Group 5 | LLY / NVDA | Group 8 | Group 1 |
| 12:33–12:55 PM | Group 7 | GOOGL / COST | Group 9 | Group 2 |
| 12:55–1:17 PM | Group 8 | CVX / VRT | Group 1 | Group 3 |
| 1:17–1:39 PM | Group 9 | AXON / MCK | Group 2 | Group 5 |

**FI623-2** — Tue Dec 1, 2026 · 6:30–9:00 PM · 15-min pitch + 10-min Q&A

| Time | Presenting | Tickers | Risk Officer | Prospective Client |
|---|---|---|---|---|
| 6:35–7:00 PM | Team 1 | MU / XOM | Team 3 | Team 4 |
| 7:00–7:25 PM | Team 2 | META / COST | Team 4 | Team 5 |
| 7:25–7:50 PM | Team 3 | KO / AMD | Team 5 | Team 1 |
| 7:50–8:15 PM | Team 4 | MSFT / LLY | Team 1 | Team 2 |
| 8:15–8:40 PM | Team 5 | AVGO / TSLA | Team 2 | Team 3 |
