/* Day Trading Gym engine: prices, fills, plan checks and strategy tests.
   Plain JavaScript with no dependencies. Runs in the browser and in Node (for the tests).
   A bar is [open, high, low, close]. A day is 78 five-minute bars, 9:30 to 16:00 New York. */
(function (root) {
  "use strict";

  const BARS = 78;            // five-minute bars in a session
  const OPENING = 3;          // the opening range is the first 15 minutes
  const LAST_ENTRY = 66;      // no new trades after 15:00
  const FEE = 0.0005;         // practice cost: 0.05% of trade value, each way
  const RISK = 100;           // every practice trade risks $100 before costs
  const MIN_REWARD = 1.5, MAX_REWARD = 5;
  const MARKETS = { BTCUSDT: "Bitcoin", ETHUSDT: "Ether", SOLUSDT: "Solana" };
  const SOURCE = "https://data.binance.vision/data/spot/";

  const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
  const round = (v, d) => { const k = 10 ** d; return Math.round((v + Number.EPSILON) * k) / k; };

  /* ---------- random numbers that can be repeated from a seed ---------- */
  function random(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (rng, list) => list[Math.floor(rng() * list.length)];

  /* ---------- dates and downloads ---------- */
  const isoDay = ms => new Date(ms).toISOString().slice(0, 10);

  /** UTC time of 9:30 New York on a date like "2026-07-20", clock changes included. */
  function sessionStart(date) {
    const guess = Date.parse(date + "T13:30:00Z");
    const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(guess));
    return guess + (9 - hour) * 3600e3;
  }
  const isWeekday = date => ![0, 6].includes(new Date(date + "T12:00:00Z").getUTCDay());

  /** Read the first file in a zip, using the browser's own decompressor. */
  async function unzip(buffer) {
    const view = new DataView(buffer), bytes = new Uint8Array(buffer);
    let end = buffer.byteLength - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error("The price file was damaged.");
    const entry = view.getUint32(end + 16, true);
    const method = view.getUint16(entry + 10, true), size = view.getUint32(entry + 20, true);
    const local = view.getUint32(entry + 42, true);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const body = bytes.subarray(start, start + size);
    if (method === 0) return new TextDecoder().decode(body);
    const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(stream).text();
  }

  /** Turn price rows into {date: bars} for full weekday sessions. */
  function parseDays(text) {
    const days = {};
    const starts = {};
    for (const line of text.split("\n")) {
      if (!/^\d/.test(line)) continue;
      const cells = line.split(",");
      let ms = Number(cells[0]);
      if (ms > 1e14) ms /= 1000; // newer files use microseconds
      const date = isoDay(ms);
      if (!(date in starts)) starts[date] = isWeekday(date) ? sessionStart(date) : NaN;
      const slot = (ms - starts[date]) / 300e3;
      if (slot >= 0 && slot < BARS && Number.isInteger(slot)) (days[date] ||= [])[slot] = cells.slice(1, 5).map(Number);
    }
    for (const date in days) {
      const bars = days[date];
      if (bars.length !== BARS || Object.keys(bars).length !== BARS || bars.flat().some(p => !(p > 0))) delete days[date];
    }
    return days;
  }

  async function fetchDays(kind, market, period) {
    const reply = await fetch(`${SOURCE}${kind}/klines/${market}/5m/${market}-5m-${period}.zip`);
    if (reply.status === 404) return {};
    if (!reply.ok) throw new Error(`The price download failed (${reply.status}).`);
    return parseDays(await unzip(await reply.arrayBuffer()));
  }

  /** Rescale so the day opens at 1,000. Hides the market and date; percentages don't change. */
  function hide(bars) {
    const k = 1000 / bars[0][0];
    return bars.map(b => b.map(p => round(p * k, 2)));
  }

  /* ---------- reading the chart: only bars up to `seen` are ever used ---------- */
  function openingRange(bars) {
    const first = bars.slice(0, OPENING);
    return { high: Math.max(...first.map(b => b[1])), low: Math.min(...first.map(b => b[2])) };
  }
  const typical = (bars, seen) => mean(bars.slice(Math.max(0, seen - 11), seen + 1).map(b => b[1] - b[2])) || 0.01;

  /** Where price is now, in words the lessons use. `up` is the side of the latest breakout. */
  function read(bars, seen) {
    const { high, low } = openingRange(bars);
    const height = high - low || 0.01, price = bars[seen][3];
    let up = null, reach = 0;
    for (let i = OPENING; i <= seen; i++) {
      const close = bars[i][3];
      if (close > high && up !== true) { up = true; reach = 0; }
      if (close < low && up !== false) { up = false; reach = 0; }
      // How far closes have run outside since price was last inside. A pullback never closes back inside.
      const out = up === null ? 0 : up ? close - high : low - close;
      reach = out <= 0 ? 0 : Math.max(reach, out);
    }
    const past = up === null ? 0 : (up ? price - high : low - price) / height;
    let state = "none";
    if (up !== null) {
      if (past <= 0) state = "failed";
      else if (past > 1) state = "late";
      else if (reach / height >= 0.5 && past <= 0.5 * reach / height) state = "pullback";
      else state = "breakout";
    }
    return { state, up, past, high, low, height, price };
  }

  const STATES = {
    none: "Price hadn't closed outside the opening range yet",
    breakout: "Price had broken out and was still near the range",
    pullback: "Price had broken out, run, and come back near the range",
    failed: "Price had broken out, then closed back inside the range",
    late: "Price had already run more than one range height past the range",
  };

  /* ---------- fills ---------- */
  /** Enter at the next bar's open, then walk forward one bar at a time. If one bar touches both
      the stop and the target, the stop counts first. Gaps past the stop fill at the worse price. */
  function simulate(bars, seen, side, stop, target, fee = FEE) {
    const sign = side === "long" ? 1 : -1, entry = bars[seen + 1][0], risk = (entry - stop) * sign;
    if (risk <= 0 || (target - entry) * sign <= 0) return { filled: false, entry, exitBar: seen + 1 };
    let exit = null, how = "close", best = 0, worst = 0, i;
    for (i = seen + 1; i < bars.length; i++) {
      const [open, high, low] = bars[i];
      const good = sign > 0 ? high : low, bad = sign > 0 ? low : high;
      if ((bad - stop) * sign <= 0) {
        exit = (open - stop) * sign < 0 ? open : stop; how = "stop";
        worst = Math.min(worst, (exit - entry) * sign / risk);
        break;
      }
      worst = Math.min(worst, (bad - entry) * sign / risk);
      if ((good - target) * sign >= 0) {
        exit = target; how = "target";
        best = Math.max(best, (target - entry) * sign / risk);
        break;
      }
      best = Math.max(best, (good - entry) * sign / risk);
    }
    if (exit === null) { i = bars.length - 1; exit = bars[i][3]; }
    const gross = (exit - entry) * sign / risk, cost = (entry + exit) * fee / risk;
    return { filled: true, entry, exit, how, exitBar: i, gross, cost, net: gross - cost, best, worst };
  }

  /* ---------- plan checks: judged only on what was visible ---------- */
  const SETUPS = {
    breakout: "Breakout",
    pullback: "Pullback after a breakout",
    failed: "Failed breakout",
    other: "Something else",
  };

  /** Numbers for a plan as the learner builds it. Values are rounded as shown on screen. */
  function planNumbers(bars, seen, side, stop, target) {
    const sign = side === "long" ? 1 : -1, price = bars[seen][3], risk = (price - stop) * sign;
    return {
      risk, reward: round((target - price) * sign / risk, 1), room: round(risk / typical(bars, seen), 1),
      cost: round(2 * price * FEE / risk, 2), position: Math.round(RISK * price / risk),
    };
  }

  function planProblem(bars, seen, side, stop, target) {
    const sign = side === "long" ? 1 : -1, price = bars[seen][3];
    if (![stop, target].every(Number.isFinite)) return "Set a stop and a target.";
    if ((price - stop) * sign <= 0) return `For a ${side}, the stop goes ${sign > 0 ? "below" : "above"} the price.`;
    if ((target - price) * sign <= 0) return `For a ${side}, the target goes ${sign > 0 ? "above" : "below"} the price.`;
    if ((price - stop) * sign < 2 * price * FEE) return "That stop is so close that costs are more than your whole risk.";
    return null;
  }

  function checkPlan(bars, seen, side, stop, target, setup) {
    const now = read(bars, seen), up = side === "long", n = planNumbers(bars, seen, side, stop, target);
    const withBreak = now.up === up;
    const fits = {
      breakout: withBreak && ["breakout", "pullback", "late"].includes(now.state),
      pullback: withBreak && now.state === "pullback",
      failed: !withBreak && now.up !== null && now.state === "failed",
    }[setup];
    // The setup was read correctly but the trade goes the wrong way.
    const wrongWay = !fits && now.up !== null && (setup === "failed" ? withBreak && now.state === "failed"
      : !withBreak && now.state !== "failed" && (setup === "breakout" || (setup === "pullback" && now.state === "pullback")));
    const right = (setup === "failed") === now.up ? "short" : "long";
    const checks = [
      { id: "setup", ok: !!fits, ...(wrongWay ? { wrongWay: true } : {}), title: "Setup matches the chart",
        text: setup === "other" ? "You chose “something else”, so there was no known setup to check."
          : wrongWay ? `Right setup, wrong direction. Price broke out ${now.up ? "upward" : "downward"}${setup === "failed" ? " and failed" : ""}, so this setup goes ${right}.`
          : fits ? `${STATES[now.state]}.` : `You chose “${SETUPS[setup].toLowerCase()}” and went ${side}. ${STATES[now.state]}${now.up === null ? "" : now.up ? " (upward breakout)" : " (downward breakout)"}.` },
      { id: "room", ok: n.room >= 1, title: "Stop has room", text: `Your stop was ${n.room.toFixed(1)} typical candles away. Aim for 1 or more.` },
      { id: "reward", ok: n.reward >= MIN_REWARD && n.reward <= MAX_REWARD, title: "Target is worth the risk",
        text: `Your target was ${n.reward.toFixed(1)} times your risk. Aim for ${MIN_REWARD} to ${MAX_REWARD}.` },
      { id: "cost", ok: n.cost <= 0.25, title: "Costs are small enough", text: `Costs were about ${n.cost.toFixed(2)}R. Aim for 0.25R or less.` },
    ];
    if (withBreak && now.past > 0) {
      checks.splice(1, 0, { id: "chase", ok: round(now.past, 1) <= 1, title: "Not chasing",
        text: `Price was ${now.past.toFixed(1)} range heights past the breakout. Over 1 is chasing.` });
    }
    return checks;
  }

  const SKIPS = {
    none: "No breakout yet",
    late: "Too late, it already ran",
    failed: "Back inside, looks messy",
    noplan: "No good stop or target",
    unsure: "I'm not sure",
  };

  const OPEN_SKIPS = ["unsure", "noplan"];

  /** A skip is judged by whether its reason matched the chart. The last two are always
      fair reasons, but they don't count towards the skill or the streak. */
  function checkSkip(bars, seen, reason) {
    const now = read(bars, seen);
    const open = OPEN_SKIPS.includes(reason), ok = open || reason === now.state;
    return [{ id: "skip", ok, title: "Reason matches the chart",
      text: open ? `${reason === "unsure" ? "Not trading when you aren't sure" : "Leaving a trade that costs too much or has no room"} is a fair choice. ${STATES[now.state]}.` : `${STATES[now.state]}.` }];
  }

  /* ---------- starting points ---------- */
  /** First bar from 9:50 to 14:00 where the chart is in this state, or -1. */
  function findState(bars, state) {
    for (let i = OPENING; i < 54; i++) if (read(bars, i).state === state) return i;
    return -1;
  }

  /** For quick reading rounds: is this moment a clear example, not a borderline one? */
  function clearCase(bars, seen) {
    const { state, up, past, high, low, height } = read(bars, seen);
    if (state === "none") return true;
    let reach = 0, ran = 0; // since the last close inside, and at any time
    for (let i = OPENING; i <= seen; i++) {
      const out = (up ? bars[i][3] - high : low - bars[i][3]) / height;
      reach = out <= 0 ? 0 : Math.max(reach, out);
      ran = Math.max(ran, out);
    }
    return { breakout: past >= 0.1 && past <= 0.8 && past >= 0.7 * reach, pullback: past >= 0.05 && reach >= 0.7 && past <= 0.4 * reach,
      failed: past <= -0.1 && ran >= 0.2, late: past >= 1.25 }[state];
  }

  /** Every clear moment in these days, grouped by state: {none: [[bars, seen], ...], ...} */
  function readingRounds(days) {
    const groups = { none: [], breakout: [], pullback: [], failed: [], late: [] };
    for (const bars of days) for (let i = OPENING + 1; i < 54; i++) if (clearCase(bars, i)) groups[read(bars, i).state].push([bars, i]);
    return groups;
  }

  function startBar(bars, focus, rng) {
    if (focus && focus !== "mixed") return findState(bars, focus);
    const roll = rng(), first = findState(bars, "breakout");
    if (roll < 0.2 || first < 0) return OPENING - 1;
    if (roll < 0.55) return first;
    return Math.min(first + 3 + Math.floor(rng() * 24), LAST_ENTRY - 12);
  }

  /* ---------- testing a rule on many days ---------- */
  /** One trade a day at most: the first time the setup appears by 14:00. */
  function ruleTrade(bars, setup) {
    const seen = findState(bars, setup);
    if (seen < 0) return null;
    const now = read(bars, seen), entry = bars[seen + 1][0];
    const long = setup === "failed" ? !now.up : now.up;
    let stop;
    if (setup === "breakout") stop = long ? now.low : now.high;                 // other side of the range
    else if (setup === "pullback") stop = (now.high + now.low) / 2;             // middle of the range
    else {                                                                      // past the day's extreme so far
      const past = bars.slice(0, seen + 1);
      stop = long ? Math.min(...past.map(b => b[2])) : Math.max(...past.map(b => b[1]));
    }
    return { seen, side: long ? "long" : "short", distance: Math.abs(entry - stop), entry };
  }

  function testRule(days, { setup = "breakout", reward = 2, fee = FEE, flip = null } = {}) {
    const trades = [];
    for (const [date, bars] of days) {
      const t = ruleTrade(bars, setup);
      if (!t) continue;
      const side = flip ? (flip() < 0.5 ? "long" : "short") : t.side, sign = side === "long" ? 1 : -1;
      const out = simulate(bars, t.seen, side, t.entry - sign * t.distance, t.entry + sign * reward * t.distance, fee);
      if (out.filled) trades.push({ date, net: out.net, gross: out.gross });
    }
    return trades;
  }

  /** Average and a rough 95% range for it. */
  function likely(values) {
    const m = mean(values);
    if (values.length < 2) return { mean: m, low: -Infinity, high: Infinity };
    const sd = Math.sqrt(values.reduce((a, v) => a + (v - m) ** 2, 0) / (values.length - 1));
    const half = 1.96 * sd / Math.sqrt(values.length);
    return { mean: m, low: m - half, high: m + half };
  }

  /* ---------- progress ---------- */
  /** Everything the progress page, the share line and Claude's coaching use. */
  function summary(drills) {
    const trades = drills.filter(d => d.action !== "skip" && d.filled);
    const missed = {};
    for (const d of drills.slice(-10)) for (const c of d.checks) if (!c.ok) missed[c.id] = (missed[c.id] || 0) + 1; // recent habits only
    let streak = 0, best = 0;
    for (const d of drills) {
      // Live help and open-ended skips don't count towards the streak, either way.
      if (d.help || OPEN_SKIPS.includes(d.reason)) continue;
      streak = d.checks.every(c => c.ok) ? streak + 1 : 0;
      best = Math.max(best, streak);
    }
    const net = trades.map(t => t.net);
    return {
      drills: drills.length, trades: trades.length, skips: drills.filter(d => d.action === "skip").length,
      wins: net.filter(r => r > 0).length, total: net.reduce((a, b) => a + b, 0),
      costs: trades.reduce((a, t) => a + t.cost, 0), average: net.length ? likely(net) : null,
      missed: Object.entries(missed).sort((a, b) => b[1] - a[1]), streak, best,
    };
  }

  /* ---------- learning: spaced questions and skills ---------- */
  const GAPS = [1, 3, 7, 16, 35]; // days until a question comes back, growing each time it's answered right
  function reviewCard(card, right, today) {
    const box = right ? Math.min(card.box + 1, GAPS.length - 1) : 0;
    return { box, due: today + GAPS[box] };
  }

  const SKILL_GOAL = 3;
  /** Five skills, each shown three times without live help. Money plays no part. */
  function skills(drills, reads) {
    const clean = d => !d.help && d.checks.every(c => c.ok);
    const count = test => Math.min(SKILL_GOAL, drills.filter(d => clean(d) && test(d)).length);
    const made = [
      { id: "read", name: "Read the chart", done: Math.min(SKILL_GOAL, reads.filter(r => r >= 8).length), how: "8 of 10 in a quick read", link: "#/read" },
      { id: "breakout", name: "Plan a breakout", done: count(d => d.setup === "breakout"), how: "every check passed, no live help", link: "#/drill/breakout" },
      { id: "pullback", name: "Plan a pullback", done: count(d => d.setup === "pullback"), how: "every check passed, no live help", link: "#/drill/pullback" },
      { id: "failed", name: "Plan a failed breakout", done: count(d => d.setup === "failed"), how: "every check passed, no live help", link: "#/drill/failed" },
      { id: "skip", name: "Stay out for the right reason", done: count(d => d.action === "skip" && !OPEN_SKIPS.includes(d.reason)), how: "skip with a reason that matches the chart", link: "#/drill/mixed" },
    ];
    return made.map(s => ({ ...s, goal: SKILL_GOAL }));
  }

  const clock = i => { const m = 575 + 5 * i; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };

  const api = { BARS, OPENING, LAST_ENTRY, FEE, RISK, MIN_REWARD, MAX_REWARD, MARKETS, SETUPS, SKIPS, STATES,
    random, pick, round, isoDay, sessionStart, isWeekday, unzip, parseDays, fetchDays, hide, openingRange, typical, read,
    simulate, planNumbers, planProblem, checkPlan, checkSkip, findState, startBar, clearCase, readingRounds, reviewCard, skills, ruleTrade, testRule, likely, summary, clock };
  root.Gym = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof self !== "undefined" ? self : globalThis);
