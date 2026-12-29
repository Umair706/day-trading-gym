/* Writes the plain web pages: the home page, one page per lesson, simulator.html,
   claude.html, privacy.html, sitemap.xml and llms.txt.
   Also writes the lesson text and licence for the plugin made for Claude's directory (plugins/day-trading-gym).
   The app draws its lessons with JavaScript, which many search and AI crawlers don't run.
   These pages hold the same words, taken from lessons.js.

   After changing a lesson or this file, run: node tools/build_pages.js */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const ROOT = path.join(__dirname, "..");
const APP = "plugins/trading-gym/app/";
const SITE = "https://umair706.github.io/day-trading-gym/";
const REPO = "https://github.com/Umair706/day-trading-gym";
const UPDATED = "2026-12-29"; // change this when the lessons or these pages change

const LESSONS = require(`../${APP}lessons.js`);
const Gym = require(`../${APP}engine.js`);
const { WORDS } = globalThis;

/* File name, page title and description for each lesson, in order. */
const PAGES = [
  ["how-to-read-a-candlestick-chart", "How to read a candlestick chart", "What a candle shows, what going long and short mean, and what day trading is. A free 3-minute lesson for beginners."],
  ["day-trading-risk-management", "Day trading risk management: stops, R and win rate", "How to choose a stop, measure risk in R, and see why winning often isn't enough. A free lesson with worked numbers."],
  ["opening-range-breakout", "The opening range breakout, step by step", "What the opening range is, what counts as a breakout, and where the entry, stop and target go. A free beginner lesson."],
  ["position-size-leverage-costs", "Position size, leverage and trading costs", "Work out how many units to buy, see how leverage can lose more than you planned, and why costs eat small trades."],
  ["market-orders-limit-orders-slippage", "Market orders, limit orders and slippage", "When to use a market or limit order, and why you can get a worse price than you saw. A free beginner lesson."],
  ["pullback-trading", "How to trade a pullback after a breakout", "What a pullback is, how it differs from chasing, and where the stop goes. A free beginner lesson with charts."],
  ["failed-breakout", "The failed breakout, explained", "How to spot a breakout that didn't hold, which way the matching trade goes, and where the stop goes."],
  ["trend-support-resistance", "Trend, support and resistance for beginners", "How to see a trend, what support and resistance are, and what to check before you choose a target."],
  ["when-not-to-trade", "When not to trade", "Four good reasons to stay out of a trade, and how to judge a skipped trade fairly."],
  ["do-day-trading-strategies-work", "Do day trading strategies really work?", "How to test a strategy fairly, and what happened when we tested the breakout on 261 Bitcoin days after costs."],
  ["trading-signals-gurus-funded-accounts", "Trading signals, gurus and funded accounts", "What the numbers say about signal groups and funded accounts, and what to ask anyone who sells trading."],
  ["trading-psychology", "Trading psychology: limits, luck and warning signs", "How accounts blow up, why a good plan can lose, and the warning signs that mean you should stop."],
  ["trading-journal", "How to review your trades with a journal", "What to write in a trading journal, how to find your most common mistake, and which wins are dangerous."],
  ["day-trading-plan", "How to write a day trading plan", "The four rules to decide before the day starts, how many trades it takes to know anything, and what to do next."],
];

const attr = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const plain = s => s.replace(/<br><br>/g, " ").replace(/<br>/g, " ").replace(/<[^>]+>/g, "");

/* ---- Charts: the app's own chart code, drawing into text instead of a browser ---- */
class Tag {
  constructor(name) { this.name = name; this.attrs = {}; this.kids = []; this.text = ""; }
  setAttribute(k, v) { this.attrs[k] = typeof v === "number" ? Math.round(v * 10) / 10 : v; }
  append(kid) { this.kids.push(kid); }
  get textContent() { return this.text; }
  set textContent(t) { this.text = t; this.kids = []; }
  getComputedTextLength() { return this.text.length * 7; }
  toString() {
    const attrs = Object.entries(this.attrs).map(([k, v]) => ` ${k}="${attr(String(v))}"`).join("");
    return `<${this.name}${attrs}>${attr(this.text)}${this.kids.join("")}</${this.name}>`;
  }
}
function loadChart() {
  const window = {}, document = { createElementNS: (_, name) => new Tag(name) };
  new Function("window", "document", "Gym", fs.readFileSync(path.join(ROOT, APP, "chart.js"), "utf8"))(window, document, Gym);
  return window.Chart;
}
const Chart = loadChart();
function chart(fig, label) {
  let open = fig.c[0] - 1; // the same example candles as in app.js
  const bars = fig.c.map(c => { const b = [open, Math.max(open, c) + 1, Math.min(open, c) - 1, c]; open = c; return b; });
  const box = new Tag("div");
  Chart.candles(box, { bars, slots: Math.max(bars.length + 3, 12), height: 210, times: false, range: fig.range && Gym.openingRange(bars),
    lines: (fig.lines || []).map(([text, price, kind]) => ({ text, price, kind })), label });
  return `<div class="chart">${box.kids.join("")}</div>`;
}

/* ---- Pages ---- */
function page({ url, title, description, up, body, data, crumb, head = "" }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${attr(title)}</title>
<meta name="description" content="${attr(description)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Day Trading Gym">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(description)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}docs/social.png">
<meta property="og:image:alt" content="Day Trading Gym, a free day trading course with a practice chart">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}${APP}icon.png">
<link rel="apple-touch-icon" href="${up}${APP}icon.png">
<link rel="stylesheet" href="${up}${APP}style.css">
<style>
main { max-width: 720px; } header, footer { max-width: 720px; }
.chart { max-width: 420px; } .chart svg { width: 100%; height: auto; }
main li { margin-bottom: 6px; max-width: 62ch; } .path li { margin: 0; max-width: none; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--tint); border-radius: 10px; padding: 12px 14px; font-size: 15px; }
details { margin: 0 0 12px; } h3 { font-size: 18px; margin: 20px 0 6px; }
</style>
<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>${crumb ? `
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Day Trading Gym", item: SITE }, { "@type": "ListItem", position: 2, name: crumb, item: SITE + url }] })}</script>` : ""}${head}
</head>
<body>
<header>
  <a class="brand" href="${up || "./"}">Day Trading Gym</a>
  <nav aria-label="Main"><a href="${up}${APP}index.html">Open the app</a><a href="${up}simulator.html">Simulator</a><a href="${up}claude.html">Claude</a><a href="${REPO}">GitHub</a></nav>
</header>
<main>
${body}
</main>
<footer>Practice only. No real money, no signals, not financial advice. Free and open source (MIT). Last updated <time datetime="${UPDATED}">${UPDATED}</time>. <a href="${REPO}">Code and sources</a>. <a href="${up}privacy.html">Privacy</a></footer>
</body>
</html>
`;
}

const COURSE = {
  "@type": "Course", "@id": `${SITE}#course`, name: "Day Trading Gym", url: SITE,
  description: "A free day trading course for beginners: 14 short lessons and practice drills on hidden past market days, with Claude as an optional coach.",
  provider: { "@type": "Person", name: "Umair706", url: "https://github.com/Umair706" },
  isAccessibleForFree: true, inLanguage: "en", educationalLevel: "Beginner", license: "https://opensource.org/license/mit", dateModified: UPDATED,
};

function lessonPage(l, i) {
  const [slug, title, description] = PAGES[i], next = PAGES[i + 1], before = PAGES[i - 1];
  const open = `../${APP}index.html#/lesson/${l.id}`;
  const steps = l.steps.map(s => `<h2>${s.t}</h2>
<p>${s.x.replace(/<br><br>/g, "</p>\n<p>")}</p>
${s.fig ? chart(s.fig, `Example chart: ${s.t}`) + "\n" : ""}<h3>Check yourself</h3>
<p>${s.q}</p>
<ul>${s.o.map(o => `<li>${o}</li>`).join("")}</ul>
<details><summary>Show the answer</summary><p><b>${s.o[s.a]}.</b> ${s.why}</p></details>`).join("\n");
  return page({
    url: `lessons/${slug}.html`, title: `${title} | Day Trading Gym`, description, up: "../", crumb: title,
    data: { "@context": "https://schema.org", "@type": "LearningResource", name: title, description, url: `${SITE}lessons/${slug}.html`,
      isAccessibleForFree: true, inLanguage: "en", educationalLevel: "Beginner", timeRequired: `PT${l.minutes}M`, dateModified: UPDATED, isPartOf: COURSE },
    body: `<p class="soft">Lesson ${l.id} of ${LESSONS.length} in a <a href="../">free day trading course</a>. About ${l.minutes} minutes.</p>
<h1>${title}</h1>
<p>${l.goal}</p>
<p><a class="btn main-btn" href="${open}">Do this lesson in the app</a></p>
${steps}
<h2>Practise it</h2>
<p>Reading isn't enough. The app lets you try this on real past market days with the date hidden, and checks your plan as well as the result. See <a href="../simulator.html">how the simulator works</a>. It's free, with no sign-up and no real money.</p>
<p><a class="btn main-btn" href="${open}">Do this lesson in the app</a></p>
<p>${[before && `Before this: <a href="${before[0]}.html">${before[1]}</a>.`, next && `Next: <a href="${next[0]}.html">${next[1]}</a>.`].filter(Boolean).join(" ")}</p>`,
  });
}

/* Questions people ask, answered in one place for the home page. */
const QUESTIONS = [
  ["Is the day trading course really free?", `Yes. The price is $0, with no paid level, no sign-up and no ads. The code and lessons are <a href="${REPO}">open source</a>.`],
  ["Who is it for?", "Complete beginners, and anyone about to pay for a trading course who wants to try the ideas first. It isn't for people looking for signals or a trading bot."],
  ["Can I practise day trading without real money?", "Yes, that's all it does. You trade past Bitcoin, Ether and Solana days with the date hidden. You choose long, short, wait or skip, then set a stop and a target."],
  ["Will it make me profitable?", `Nobody can promise that, and most people who day trade lose money. In our own test, <a href="${REPO}/blob/main/research/evidence.md">none of the three strategies in the course clearly made money</a> after costs. You can run the test yourself in the Lab.`],
  ["Do I need Claude or any AI to use it?", "No. The course runs in your browser without it. If you use Claude, it can look at your drills and give you one habit to fix."],
  ["How do I learn day trading with Claude?", "The easy way needs no setup: play a few drills, open Progress in the app and tap Open in Claude. If you use Claude Code, you can also <a href=\"claude.html\">install the plugin on your computer</a>."],
  ["Does it cover stocks?", "The drills use crypto prices on weekdays, from 9:30 to 16:00 New York time. The ideas in the lessons are used in stocks too, but stocks may behave differently."],
];

function homePage() {
  const description = "Free day trading course for beginners. 14 short lessons and a trading simulator that replays hidden past market days. No sign-up, no real money.";
  return page({
    url: "", title: "Free day trading course with a practice simulator | Day Trading Gym", description, up: "",
    data: { "@context": "https://schema.org", ...COURSE, hasPart: PAGES.map(([slug, name]) => ({ "@type": "LearningResource", name, url: `${SITE}lessons/${slug}.html` })) },
    // People who have started, and links to a place in the app, skip this page.
    head: `
<script>
try {
  if (location.hash.startsWith("#/") || localStorage.getItem("day-trading-gym")) location.replace("${APP}index.html" + location.hash);
} catch { /* storage is blocked: stay here */ }
</script>`,
    body: `<h1>Learn day trading by practising, for free</h1>
<p>I built a free AI day trading course after researching more than 10 paid trading courses. You get 14 short lessons and a simulator that replays real past market days with the date hidden.</p>
<p><a class="btn main-btn wide" href="${APP}index.html">Start lesson 1</a></p>
<p class="soft">Works on a phone or a computer. No sign-up, nothing to install, no real money.</p>
<p><img src="docs/demo.gif" width="320" height="591" style="max-width:100%;height:auto;border-radius:14px" alt="A drill: a hidden market day, a stop and target, then the result and the plan score"></p>
<h2>How it works</h2>
<p>After every drill you find out <b>two things</b>: how the trade went, and how good your plan was. A good plan can lose and a bad plan can win. Learning to tell them apart is the point.</p>
<p>Short warm-ups bring old questions back just before you'd forget them. The Lab tests each strategy in the course on a year of prices, after costs, with the losers included. Read more about <a href="simulator.html">the day trading simulator</a>.</p>
<h2>The 14 lessons</h2>
<p>Read them here, or do them in the app with practice after each one.</p>
<ol class="path">
${LESSONS.map((l, i) => `<li><a href="lessons/${PAGES[i][0]}.html"><span class="num">${l.id}</span><span><b>${PAGES[i][1]}</b><span class="soft small">${l.goal}</span></span></a></li>`).join("\n")}
</ol>
<h2>Common questions</h2>
${QUESTIONS.map(([q, a]) => `<h3>${q}</h3>\n<p>${a}</p>`).join("\n")}
<h2>Words used in the course</h2>
<dl>${WORDS.map(([w, x]) => `<dt>${w}</dt><dd>${x}</dd>`).join("")}</dl>
<h2>How it was made</h2>
<p>I read public outlines and reviews of <a href="${REPO}/blob/main/research/courses.md">13 paid courses</a>. I didn't buy or take them, and nothing is copied from them. I used Claude to help research and build this. The <a href="${REPO}/blob/main/research/evidence.md">studies and strategy tests</a> and the <a href="${REPO}/blob/main/research/learning.md">research behind the teaching</a> are public, so please check my work.</p>`,
  });
}

function simulatorPage() {
  const title = "Free day trading simulator for beginners";
  const description = "Practise day trading free in your browser on real past market days with the date hidden. Set a stop and target, then see the result and a plan check.";
  const open = hash => `${APP}index.html#/${hash}`;
  return page({
    url: "simulator.html", title: `${title} | Day Trading Gym`, description, up: "", crumb: title,
    data: { "@context": "https://schema.org", "@type": "WebApplication", name: "Day Trading Gym simulator", description, url: `${SITE}simulator.html`,
      applicationCategory: "EducationalApplication", operatingSystem: "Any", browserRequirements: "Needs JavaScript", isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, dateModified: UPDATED },
    body: `<h1>${title}</h1>
<p>Trade real past market days without real money. The market and date are hidden, so you can't remember what happened next. It runs in your browser on a phone or a computer, with no sign-up.</p>
<p><a class="btn main-btn wide" href="${open("drill/mixed")}">Start a drill</a></p>
<h2>What happens in a drill</h2>
<ol>
<li>You see the start of a day, one candle for every 5 minutes, with the opening range marked in grey.</li>
<li>You choose <b>long</b>, <b>short</b>, <b>wait</b> or <b>skip</b>.</li>
<li>If you trade, you drag your stop and target on the chart and say what you see: a breakout, a pullback, a failed breakout or something else.</li>
<li>The rest of the day plays out in a few seconds.</li>
<li>You get two answers: how the trade went after costs, and how good your plan was.</li>
</ol>
<h2>Ways to practise</h2>
<ul>
<li><a href="${open("drill/breakout")}">Breakout drills</a>, <a href="${open("drill/pullback")}">pullback drills</a> and <a href="${open("drill/failed")}">failed breakout drills</a> start at that moment of the day.</li>
<li><a href="${open("daily")}">Today's drill</a> is the same hidden day for everyone.</li>
<li><a href="${open("read")}">Quick read</a> shows ten charts in about 2 minutes, to train your eye.</li>
<li><a href="${open("lab")}">The Lab</a> tests a strategy on a year of past Bitcoin prices, after costs.</li>
</ul>
<h2>How trades are filled</h2>
<p>You get in at the opening price of the next candle. If one candle touches both your stop and your target, the stop counts first. Costs are 0.05% each way. Any trade still open at 16:00 New York time is closed. These rules are a little strict on purpose, so practice doesn't look better than real life.</p>
<h2>How it differs from paper trading</h2>
<p>Paper trading usually follows the live market, so one day of practice takes a day. Here a full day takes a minute or two, and you can stop at any time. But there's no live market, no order book, and no practice at using a broker's screen. If you go further, a broker's demo account is the next step.</p>
<h2>What it can't tell you</h2>
<p>It can't tell you whether you'd make money. The drills use Bitcoin, Ether and Solana prices, so stocks may behave differently. In our own test, passing every plan check <a href="${REPO}/blob/main/research/evidence.md#do-the-plan-checks-predict-winning-trades">didn't predict winning trades</a>.</p>
<h2>New to trading?</h2>
<p>Start with <a href="lessons/${PAGES[0][0]}.html">how to read a candlestick chart</a> and <a href="lessons/${PAGES[1][0]}.html">day trading risk management</a>, or see <a href="./">all 14 free lessons</a>.</p>`,
  });
}

/* Setting up the Claude Code plugin from a copy of the repo. The README has the same steps. */
function claudePage() {
  const title = "Learn day trading with Claude", description = "Two free ways to use Claude as your day trading practice coach: send your drills from the app, or install the Claude Code plugin from GitHub.";
  const commands = lines => `<pre><code>${lines.map(attr).join("\n")}</code></pre>`;
  return page({
    url: "claude.html", title: `${title} | Day Trading Gym`, description, up: "", crumb: title,
    data: { "@context": "https://schema.org", "@type": "WebPage", name: title, description, url: `${SITE}claude.html`, isPartOf: COURSE, dateModified: UPDATED },
    body: `<h1>${title}</h1>
<p>Claude can look at your practice drills and pick the one habit to fix first. It's optional: the course and the simulator work without it.</p>
<h2>The easy way: from the app</h2>
<p>Play a few drills, open <a href="${APP}index.html#/progress">Progress</a> and tap <b>Open in Claude</b>. The message is written for you, and you can read it before you send it. You need a Claude account.</p>
<h2>In Claude Code: install the plugin on your computer</h2>
<p>With the plugin, Claude reads your drills by itself, opens the real chart of one, and can teach any lesson as a conversation. It isn't in Claude's plugin directory yet, so you install it from a copy of the repo. You need <a href="https://code.claude.com/docs/en/setup">Claude Code</a>, <a href="https://git-scm.com/downloads">Git</a> and <a href="https://www.python.org/downloads/">Python</a> 3.9 or newer.</p>
<p>Open a terminal and run these one at a time:</p>
${commands([`git clone ${REPO}.git`, "cd day-trading-gym", "claude plugin marketplace add ./", "claude plugin install trading-gym@day-trading-gym", "claude"])}
<p>The last line opens Claude Code. Then type:</p>
${commands(["/trading-gym:start"])}
<p>The gym opens in your browser. After a few drills, type <code>/trading-gym:coach</code> for feedback, or <code>/trading-gym:lesson 3</code> to have Claude teach lesson 3.</p>
<p>Keep the day-trading-gym folder, because the plugin runs from it. The <a href="${REPO}#set-up-the-claude-code-plugin">README</a> explains how to update, remove or fix it.</p>
<h2>What Claude won't do</h2>
<p>The plugin can't place trades, and it tells Claude never to promise profit, give signals or suggest a real trade. Claude can still make mistakes, so check what it says against the lessons. This is practice, not financial advice.</p>
<p>This project is independent. It isn't made or endorsed by Anthropic.</p>`,
  });
}

function privacyPage() {
  const title = "Privacy", description = "What Day Trading Gym and its Claude plugins store, and who can see it. No accounts, no ads, no tracking code.";
  return page({
    url: "privacy.html", title: `${title} | Day Trading Gym`, description, up: "", crumb: title,
    data: { "@context": "https://schema.org", "@type": "WebPage", name: title, description, url: `${SITE}privacy.html`, dateModified: UPDATED },
    body: `<h1>Privacy</h1>
<p>Day Trading Gym has no accounts, no ads and no tracking code. I don't receive any information about you or your drills.</p>
<h2>The web app</h2>
<ul>
<li><b>Your progress</b> stays in your own browser: your drills, lessons and the trading plan you write. It's kept until you delete it on the Progress page or clear your browser's data.</li>
<li><b>GitHub</b> hosts these pages, so it can see your internet address when you visit. See <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub's privacy statement</a>.</li>
<li><b>Binance</b> provides the past prices. Your browser downloads them from data.binance.vision, so Binance can see your internet address too. Your drills aren't sent there.</li>
</ul>
<h2>Coaching with Claude</h2>
<p>Claude only sees your drills if you send them. In the app, that's when you tap Open in Claude or paste the message yourself. Anthropic then handles it like any other message you send to Claude, under <a href="https://www.anthropic.com/legal/privacy">its privacy policy</a>.</p>
<h2>The Claude plugins</h2>
<ul>
<li><b>day-trading-gym</b>, the version made for Claude's plugin directory, is only written instructions and lesson text. It runs no programs, and saves and sends nothing.</li>
<li><b>trading-gym</b>, the version you install in Claude Code from GitHub, also saves your progress in a folder called .trading-gym in your home folder, so Claude can read your drills there. Delete that folder to remove it.</li>
</ul>
<h2>Questions</h2>
<p><a href="${REPO}/issues">Open an issue on GitHub</a>. Issues are public, so don't put private details in one.</p>`,
  });
}

/* The lessons as text for the directory plugin, which has no app inside it. */
function lessonText() {
  return `# The 14 lessons

Prices in the examples are made up. Every practice day starts at a price of 1,000.

${LESSONS.map((l, i) => `## Lesson ${l.id}: ${l.title}

Goal: ${l.goal} Page: ${SITE}lessons/${PAGES[i][0]}.html

${l.steps.map((s, k) => `### ${l.id}.${k + 1} ${s.t}

${s.x.replace(/<br>/g, "\n").replace(/<\/?b>/g, "**")}
${s.fig ? `\nChart: ${SITE}#/lesson/${l.id}/${k + 1}\n` : ""}
Question: ${s.q}
${s.o.map((o, j) => `- ${o}${j === s.a ? " (right answer)" : ""}`).join("\n")}

Why: ${s.why}`).join("\n\n")}`).join("\n\n")}
`;
}

function build() {
  const urls = ["", "simulator.html", "claude.html", "privacy.html", ...PAGES.map(([slug]) => `lessons/${slug}.html`)];
  return {
    "index.html": homePage(),
    ...Object.fromEntries(LESSONS.map((l, i) => [`lessons/${PAGES[i][0]}.html`, lessonPage(l, i)])),
    "simulator.html": simulatorPage(),
    "claude.html": claudePage(),
    "privacy.html": privacyPage(),
    "plugins/day-trading-gym/skills/lesson/lessons.md": lessonText(),
    "plugins/day-trading-gym/LICENSE": fs.readFileSync(path.join(ROOT, "LICENSE"), "utf8"),
    "sitemap.xml": `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${UPDATED}</lastmod></url>`).join("\n")}
</urlset>
`,
    "llms.txt": `# Day Trading Gym

> A free, open source day trading course for beginners. It has 14 short lessons and a browser simulator that replays hidden past market days, with Claude as an optional coach. No sign-up, no signals, no real money.

It teaches planning and risk. It doesn't promise profit: none of its three strategies clearly made money after costs in its own test.

- [Start the course](${SITE}): runs in any modern browser
- [Source code](${REPO}): MIT licence
- [Day trading simulator](${SITE}simulator.html): how the practice drills work
- [Learn day trading with Claude](${SITE}claude.html): coaching from the app, or the Claude Code plugin

## Lessons

${LESSONS.map((l, i) => `- [${PAGES[i][1]}](${SITE}lessons/${PAGES[i][0]}.html): ${plain(l.goal)}`).join("\n")}

## Research

- [Strategy tests and studies](${REPO}/blob/main/research/evidence.md)
- [What 13 paid courses cover](${REPO}/blob/main/research/courses.md)
- [How the course teaches](${REPO}/blob/main/research/learning.md)
`,
  };
}

module.exports = { build, PAGES };
if (require.main === module) {
  for (const [file, text] of Object.entries(build())) {
    fs.mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true });
    fs.writeFileSync(path.join(ROOT, file), text);
  }
}
