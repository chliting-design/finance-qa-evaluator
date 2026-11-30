// public/config.js — class configuration shared by the instructor page (index.html)
// and the judge page (judge.html). Edit this file for a new class or term.
// Keep student names out of it if the repository is public.

const COURSE = { code: "FI 623", title: "Investments", term: "Fall 2026" };

// One entry per section. `unit` is what the schedule calls a group.
// Student names are intentionally NOT included here (this file is public).
const SECTIONS = [
  {
    id: "FI623-1", label: "FI623-1", unit: "Group", judges: "External judges",
    when: "Tue Dec 1, 2026 · 11:00 AM–1:50 PM · 12-min pitch + 10-min Q&A",
    slots: [
      { time: "11:05–11:27 AM",    group: "Group 1", tickers: "MSFT / AMZN",  risk: "Group 3", client: "Group 7" },
      { time: "11:27–11:49 AM",    group: "Group 2", tickers: "JNJ / HOOD",   risk: "Group 5", client: "Group 8" },
      { time: "11:49 AM–12:11 PM", group: "Group 3", tickers: "KO / META",    risk: "Group 7", client: "Group 9" },
      { time: "12:11–12:33 PM",    group: "Group 5", tickers: "LLY / NVDA",   risk: "Group 8", client: "Group 1" },
      { time: "12:33–12:55 PM",    group: "Group 7", tickers: "GOOGL / COST", risk: "Group 9", client: "Group 2" },
      { time: "12:55–1:17 PM",     group: "Group 8", tickers: "CVX / VRT",    risk: "Group 1", client: "Group 3" },
      { time: "1:17–1:39 PM",      group: "Group 9", tickers: "AXON / MCK",   risk: "Group 2", client: "Group 5" },
    ],
  },
  {
    id: "FI623-2", label: "FI623-2", unit: "Team", judges: "Alumni judges",
    when: "Tue Dec 1, 2026 · 6:30–9:00 PM · 15-min pitch + 10-min Q&A",
    slots: [
      { time: "6:35–7:00 PM", group: "Team 1", tickers: "MU / XOM",    risk: "Team 3", client: "Team 4" },
      { time: "7:00–7:25 PM", group: "Team 2", tickers: "META / COST", risk: "Team 4", client: "Team 5" },
      { time: "7:25–7:50 PM", group: "Team 3", tickers: "KO / AMD",    risk: "Team 5", client: "Team 1" },
      { time: "7:50–8:15 PM", group: "Team 4", tickers: "MSFT / LLY",  risk: "Team 1", client: "Team 2" },
      { time: "8:15–8:40 PM", group: "Team 5", tickers: "AVGO / TSLA", risk: "Team 2", client: "Team 3" },
    ],
  },
];

// Who is asking. The brief is sent to the model so it can judge whether the
// question stays in role. Edit the briefs to match your assignment sheet.
const ROLES = {
  judge: {
    label: "External judge", graded: false,
    hint: "Judges question as a competing active fund manager, a skeptical investor, or a valuation analyst. Their question is not graded — only the presenters' response is scored.",
    brief: "An external industry or alumni judge, questioning as a competing active fund manager (why your two names over mine, what is your edge), a skeptical investor (what is priced in, why now, what if you are wrong), or a valuation analyst (multiples, DCF assumptions, margins, growth, what the price implies). Do NOT grade the question. Score only the presenters' response, judged against the specific challenge the judge posed.",
  },
  risk: {
    label: "Risk Officer", graded: true,
    hint: "Should probe downside: volatility, drawdown, correlation between the two names, concentration, valuation risk, leverage, scenario/stress, what breaks the thesis.",
    brief: "The firm's Risk Officer reviewing this two-stock recommendation before it reaches clients. A strong Risk Officer question targets what could go wrong with THESE positions: volatility and drawdown history, correlation and concentration between the two names, valuation risk, leverage or balance-sheet fragility, sensitivity to rates, macro or sector shocks, scenario or stress outcomes, position sizing and exit discipline, and what evidence would falsify the thesis.",
  },
  client: {
    label: "Prospective Client", graded: true,
    hint: "Should probe suitability and value: thesis in plain terms, expected return vs. risk, horizon, fit in a portfolio, costs, what would change the recommendation.",
    brief: "A prospective client deciding whether to act on this recommendation. A strong Prospective Client question tests whether it is right for them: the thesis in plain language, expected return relative to the risk taken, time horizon, how the two names fit in a diversified portfolio, costs and taxes, what the group would do if prices moved sharply against them, and what would make them change the recommendation.",
  },
  other: {
    label: "Other", graded: true,
    hint: "Any other student or audience member. Graded on relevance and depth; no role requirement.",
    brief: "A student or audience member with no assigned role. Grade relevance and depth; role fidelity does not apply.",
  },
};

// Personas external judges may adopt. Used by the judge page's question
// suggestions and sent to the model so responses are judged against the
// challenge actually posed.
const JUDGE_PERSONAS = [
  { id: "FUND_MANAGER", label: "Competing active fund manager",
    brief: "You run a competing active fund. Press on edge: why these two names over the obvious alternatives, what the students know that the market does not, how the position is sized and when they would exit." },
  { id: "SKEPTICAL_INVESTOR", label: "Skeptical investor",
    brief: "You are a skeptical investor. Press on what is already priced in, why now, what the catalyst is, what happens to the thesis if the macro or the sector turns, and what would make them admit they were wrong." },
  { id: "VALUATION_ANALYST", label: "Valuation analyst",
    brief: "You are a valuation analyst. Press on multiples versus peers and the stock's own history, the DCF assumptions (growth, margins, discount rate, terminal value), and what the current price implies that the pitch must beat." },
];
