/* Day Trading Gym screens: course, drill, lab and progress. */
(function () {
  "use strict";
  const G = window.Gym, LESSONS = window.LESSONS, WORDS = window.WORDS, Chart = window.Chart;
  const main = document.getElementById("main");
  const SITE = "https://umair706.github.io/day-trading-gym/";
  const HELP = {
    setup: ["Name the setup only when the chart shows it. If it doesn't, wait or skip.", 3],
    chase: ["Price had already run. Let it come back, or leave it.", 3],
    room: ["Give the stop at least one normal candle of space.", 2],
    reward: ["Move the target until it's 1.5 to 5 times your risk. If that looks too far, skip.", 2],
    cost: ["Use a stop at least 4 points away so costs stay small.", 4],
    skip: ["Before you skip, say what the chart shows: no breakout, too late, or back inside.", 9],
  };
  const NAMES = { setup: "Setup didn't match the chart", chase: "Chasing a move that already ran", room: "Stop too close",
    reward: "Target too near or too far", cost: "Costs too big for the risk", skip: "Skip reason didn't match the chart" };

  /* ---------- small helpers ---------- */
  /** el("button", {class, onclick, text or html}, ...children) */
  function el(tag, props = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null) continue;
      if (k === "text") e.textContent = v;
      else if (k === "html") e.innerHTML = v; // only ever used with this app's own text
      else if (k.startsWith("on")) e[k] = v;
      else if (k === "value") e.value = v;
      else e.setAttribute(k, v);
    }
    e.append(...children.filter(c => c !== null && c !== undefined));
    return e;
  }
  const put = (box, ...children) => box.replaceChildren(...children.filter(Boolean)); // skips the parts that don't apply
  const show = (...children) => { redraws = []; put(main, ...children); };
  const money = r => { const d = Math.round(r * G.RISK); return `${d < 0 ? "−" : "+"}\u2060$${Math.abs(d)}`; }; // the joiner keeps the sign on the same line
  /** Leave space on the right so the entry, stop and target names never cover candles. */
  const roomy = count => Math.max(Math.ceil(count * 1.22) + 2, 36);
  /** Move the keyboard and screen reader to what just changed. */
  function focusOn(e) { e.setAttribute("tabindex", "-1"); e.focus({ preventScroll: true }); }
  /** Point at what's missing, where the learner can see it. */
  function nudge(message, where) {
    for (const e of [message, where]) { e.classList.remove("nudge"); void e.offsetWidth; e.classList.add("nudge"); }
    where.scrollIntoView({ block: "nearest" });
    message.scrollIntoView({ block: "nearest" });
  }
  /** A price as people type it: 1005, 1005.5, 1005,5 or 1,005. Null if it isn't one yet. Days start at 1,000. */
  function typedPrice(text) {
    const t = text.trim(), v = Number(/^\d{1,3},\d{3}(\.\d*)?$/.test(t) ? t.replace(",", "") : t.replace(",", "."));
    return t && v >= 300 && v <= 3000 ? G.round(v, 2) : null;
  }
  /** Draw something now and again when the screen changes width, such as when a phone is turned. */
  let redraws = [], width = innerWidth;
  function later(draw) { redraws.push(draw); queueMicrotask(draw); }
  addEventListener("resize", () => { if (innerWidth === width) return; width = innerWidth; for (const draw of redraws) draw(); });
  const signed = (r, d = 1) => `${r < 0 ? "−" : "+"}${Math.abs(r).toFixed(d)}R`;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const icon = ok => el("span", { class: "icon", text: ok ? "✓" : "✗", "aria-label": ok ? "passed" : "missed" });

  /* ---------- saved progress: this browser, and a file when Claude Code runs the app ---------- */
  const KEY = "day-trading-gym";
  const LOCAL = ["127.0.0.1", "localhost"].includes(location.hostname);
  const blank = () => ({ v: 1, drills: [], lessons: {}, plan: "", help: true, cards: {}, reads: [], days: [], goal: 3, savedAt: 0, resetAt: 0 });
  let store = blank();
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /** Keep only the parts of saved data that make sense, so damaged data can't break the app. */
  function clean(s) {
    if (!s || typeof s !== "object" || s.v !== 1) return null;
    const base = blank(), out = {};
    for (const k in base) out[k] = s[k] !== null && typeof s[k] === typeof base[k] && Array.isArray(s[k]) === Array.isArray(base[k]) ? s[k] : base[k];
    out.drills = out.drills.filter(d => d && d.id && d.market && d.date && Array.isArray(d.checks));
    out.reads = out.reads.filter(x => x && x.id && x.score >= 0);
    for (const k in out.cards) if (!(out.cards[k] && out.cards[k].due >= 0 && out.cards[k].box >= 0)) delete out.cards[k];
    if (s.faded) out.faded = true;
    if (s.daily) out.daily = s.daily;
    return out;
  }
  /** Combine two copies (another tab, or the file Claude reads) without losing work from either. */
  function merge(a, b) {
    if (!a || !b) return a || b;
    if (b.savedAt > a.savedAt) [a, b] = [b, a]; // a is the newer copy
    if (b.savedAt < a.resetAt) return a;        // b is from before a reset
    const byId = (x, y) => [...new Map([...x, ...y].map(e => [e.id, e])).values()].sort((p, q) => (p.id < q.id ? -1 : 1));
    return { ...a, drills: byId(b.drills, a.drills), reads: byId(b.reads, a.reads), lessons: { ...b.lessons, ...a.lessons },
      cards: { ...b.cards, ...a.cards }, days: [...new Set([...b.days, ...a.days])], plan: a.plan || b.plan };
  }
  function stored() { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return null; } }
  async function load() {
    store = stored() || store;
    if (!LOCAL) return;
    try {
      const reply = await fetch("api/progress");
      if (reply.ok) store = merge(store, clean(await reply.json()));
    } catch { /* opened without the helper program */ }
  }
  function save() {
    store = merge({ ...store, savedAt: Date.now() }, stored());
    const text = JSON.stringify({ ...store, summary: G.summary(store.drills), skills: allSkills() }); // the last two are for Claude's coaching
    try { localStorage.setItem(KEY, text); } catch { /* private browsing */ }
    if (LOCAL) fetch("api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: text }).catch(() => {});
  }
  addEventListener("storage", e => { if (e.key === KEY) store = merge(store, stored()); });

  /* ---------- practice days, spaced questions and what to do next ---------- */
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
  function practised() { if (!store.days.includes(today())) store.days.push(today()); }
  const daysThisWeek = () => { const monday = today() - (today() + 3) % 7; return store.days.filter(d => d >= monday).length; };
  const QUESTIONS = Object.fromEntries(LESSONS.flatMap(l => l.steps.map(s => [s.t, { ...s, lesson: l }])));
  const due = () => Object.keys(store.cards).filter(k => QUESTIONS[k] && store.cards[k].due <= today());
  const allSkills = () => G.skills(store.drills, store.reads.map(x => x.score));
  const complete = () => LESSONS.every(l => store.lessons[l.id]) && allSkills().every(k => k.done === k.goal);

  /** The one thing worth doing now: old questions first, then a lesson, then the weakest skill. */
  function nextStep() {
    const waiting = due().length, lesson = LESSONS.find(l => !store.lessons[l.id]);
    if (waiting >= 3) return { text: `Warm up: ${Math.min(waiting, 6)} quick questions`, link: "#/warmup", why: "Remembering something just before you'd forget it helps it stay." };
    // After each setup lesson, one clean plan comes before the next lesson.
    const setup = [[3, "breakout"], [6, "pullback"], [7, "failed"]].find(([id, k]) => store.lessons[id] && !store.drills.some(d => d.setup === k && d.checks.every(c => c.ok)));
    if (setup) return { text: `Practise: ${G.SETUPS[setup[1]].toLowerCase()}`, link: `#/drill/${setup[1]}`, why: "Get one plan with every check passed, then move on." };
    if (store.lessons[7] && !store.reads.length) return { text: "Quick read: 10 real charts", link: "#/read", why: "You know all five situations now. Train your eye to spot them. About 2 minutes." };
    if (lesson) return { text: `Lesson ${lesson.id}: ${lesson.title}`, link: `#/lesson/${lesson.id}`, why: `${lesson.goal} About ${lesson.minutes} minutes.` };
    const weak = allSkills().filter(k => k.done < k.goal).sort((a, b) => a.done - b.done)[0];
    if (weak) return { text: weak.name, link: weak.link, why: `${weak.done} of ${weak.goal} done: ${weak.how}.` };
    return { text: "Play a mixed drill", link: "#/drill/mixed", why: "You've finished the course. Keep the habit fresh." };
  }

  function example(s) {
    const box = el("div", { class: "chart" }), bars = exampleBars(s.fig.c);
    later(() => Chart.candles(box, { bars, slots: Math.max(bars.length + 3, 12), height: 210, times: false, range: s.fig.range && G.openingRange(bars),
      lines: (s.fig.lines || []).map(([text, price, kind]) => ({ text, price, kind })), label: "Example chart for this question" }));
    return box;
  }

  /** A question with shuffled answers. `done(first)` runs once it's answered right; `first` = no mistakes. */
  function question(s, done) {
    const why = el("div", { class: "note", hidden: "", role: "status" });
    let first = true;
    const order = s.o.map((text, i) => ({ text, right: i === s.a, k: Math.random() })).sort((a, b) => a.k - b.k);
    const options = el("div", { class: "options" }, ...order.map(o => el("button", { text: o.text, onclick: e => {
      e.currentTarget.classList.add(o.right ? "right" : "wrong");
      why.hidden = false;
      if (o.right) {
        why.textContent = `Right. ${s.why}`;
        for (const b of options.children) b.disabled = true;
        done(first);
      } else {
        first = false; e.currentTarget.disabled = true;
        why.textContent = "Not this one. Have another go.";
      }
    } })));
    return [el("h2", { text: s.q }), options, why];
  }

  /* ---------- finding a past day ---------- */
  async function findDay(rng, focus, used, from, span, strict = false) {
    let failures = 0;
    for (let tries = 0; tries < 25; tries++) {
      const market = G.pick(rng, Object.keys(G.MARKETS));
      const date = G.isoDay(from + Math.floor(rng() * span) * 864e5);
      if (!G.isWeekday(date) || used.has(market + date)) continue;
      let raw;
      while (raw === undefined) {
        try { raw = (await G.fetchDays("daily", market, date))[date] || null; }
        catch (err) { if (++failures > 2) throw err; if (!strict) break; } // strict: never swap the day because of a bad connection
      }
      if (!raw) continue;
      const bars = G.hide(raw), seen = G.startBar(bars, focus, rng);
      if (seen >= 0) return { market, date, bars, seen, focus };
    }
    throw new Error("No matching day was found.");
  }
  const ready = {}; // the next drill of each kind loads while you're still on this one
  function newDay(focus) {
    const used = new Set(store.drills.map(d => d.market + d.date));
    const rng = G.random(crypto.getRandomValues(new Uint32Array(1))[0]);
    return findDay(rng, focus, used, Date.now() - 760 * 864e5, 755);
  }
  function prefetch(focus) {
    if (ready[focus]) return;
    ready[focus] = newDay(focus);
    ready[focus].catch(() => { delete ready[focus]; });
  }
  function takeDay(focus) {
    const day = ready[focus] || newDay(focus);
    delete ready[focus];
    return day;
  }
  const dailyNumber = () => Math.floor(Date.now() / 864e5) - Math.floor(Date.UTC(2026, 11, 26) / 864e5);
  /** Everyone gets the same hidden day on the same date. */
  const dailyDay = number => findDay(G.random(number * 7919), "mixed", new Set(), Date.UTC(2024, 0, 1), 1000, true);

  /* ---------- course ---------- */
  function home() {
    const done = LESSONS.filter(l => store.lessons[l.id]).length, next = nextStep(), skills = allSkills();
    const isNew = !done && !store.drills.length;
    const played = store.drills.some(d => d.daily === dailyNumber());
    const share = Math.round((done + skills.reduce((a, k) => a + k.done / k.goal, 0)) / (LESSONS.length + skills.length) * 100);
    show(
      el("h1", { text: isNew ? "Learn day trading by doing it" : complete() ? "Course complete" : "Your next step" }),
      isNew ? el("p", { text: "Short lessons, then practice on real past market days with the date hidden. Every time, you find out how the trade went and how good your plan was. Free, no sign-up, no real money." }) : null,
      el("div", { class: "card" },
        el("p", { class: "soft", style: "margin-bottom:10px", text: next.why }),
        el("a", { class: "btn main-btn wide", href: next.link, text: isNew ? "Start lesson 1" : next.text })),
      store.lessons[3] || store.drills.length ? el("div", { class: "row", style: "margin-bottom:20px" }, // once the words they need have been taught
        el("a", { class: "btn", href: "#/daily", text: played ? "Today's drill: done ✓" : "Today's drill" }),
        store.lessons[7] || store.reads.length ? el("a", { class: "btn", href: "#/read", text: "Quick read (2 min)" }) : null) : null,
      isNew ? null : el("div", { class: "card" },
        el("div", { class: "row", style: "justify-content:space-between" }, el("b", { text: `Course ${share}% complete` }),
          el("span", { class: "soft small", text: `${daysThisWeek()} of ${store.goal} practice days this week${daysThisWeek() >= store.goal ? " ✓" : ""}` })),
        el("div", { class: "bar", style: "margin:10px 0 0" }, el("i", { style: `width:${share}%` })),
        complete() ? el("a", { class: "btn", style: "margin-top:12px", href: "#/finish", text: "See your result" }) : null),
      ...groups().map(([name, list]) => el("section", {}, el("h2", { text: name }), el("ol", { class: "path" }, ...list.map(l => el("li", { class: store.lessons[l.id] ? "done" : undefined },
        el("a", { href: `#/lesson/${l.id}` },
          el("span", { class: "num", text: store.lessons[l.id] ? "✓" : l.id }),
          el("span", {}, el("b", { text: l.title }), el("span", { class: "soft small", text: l.goal })),
          el("span", { class: "soft small", text: `${l.minutes} min` }))))))),
      el("h2", { text: "Five skills to show" }), el("p", { text: "You learn these by practising, not by reading. Profit doesn't count, because luck can do that." }), skillList(skills));
    prefetch("mixed");
  }
  function groups() {
    const out = [];
    for (const l of LESSONS) { if (l.part) out.push([l.part, []]); out[out.length - 1][1].push(l); }
    return out;
  }
  const skillList = skills => el("ul", { class: "path" }, ...skills.map(k => el("li", {}, el("a", { href: k.link },
    el("span", { class: "dots", "aria-label": `${k.done} of ${k.goal}`, text: "●".repeat(k.done) + "○".repeat(k.goal - k.done) }),
    el("span", {}, el("b", { text: k.name }), el("span", { class: "soft small", text: k.how }))))));

  function finishPage() {
    const s = G.summary(store.drills);
    const text = `I finished Day Trading Gym 🎓\n${LESSONS.length} lessons, 5 skills, ${s.drills} drills on hidden market days.\nBiggest lesson: a good plan can lose, and a bad plan can win.`;
    show(el("h1", { text: complete() ? "You finished the course" : "Not finished yet" }),
      el("p", { text: complete() ? `${LESSONS.length} lessons, five skills and ${s.drills} drills. You can now read a chart, plan a trade with a limited loss, and stay out for good reasons. That doesn't mean you'd make money, and you know why.` : "Finish every lesson and show all five skills three times." }),
      complete() ? el("div", { class: "row" }, el("button", { class: "main-btn", text: "Share", onclick: e => shareText(text, e.currentTarget) }), el("a", { class: "btn", href: "#/lesson/14", text: "Read “What comes next” again" })) : skillList(allSkills()));
  }

  /** Everything you can practise, in one place. */
  function practice() {
    const n = due().length, item = (href, name, sub) => el("li", {}, el("a", { class: "two", href }, el("span", {}, el("b", { text: name }), el("span", { class: "soft small", text: sub }))));
    show(el("h1", { text: "Practice" }), el("ul", { class: "path" },
      item("#/drill/mixed", "Mixed drill", "Any kind of day. You decide: long, short, wait or skip."),
      item("#/daily", "Today's drill", "One day, the same for everyone. No live checks."),
      item("#/read", "Quick read", "10 real charts. Name what you see. About 2 minutes."),
      item("#/warmup", n ? `Warm-up: ${n} ready` : "Warm-up", n ? "Questions from your lessons, back at the right time." : "Nothing due yet. Lesson questions come back here later."),
      item("#/drill/breakout", "Breakout drills", "Start right at a breakout."),
      item("#/drill/pullback", "Pullback drills", "Start when price has come back near the range."),
      item("#/drill/failed", "Failed breakout drills", "Start when a breakout has just failed.")));
    prefetch("mixed");
  }

  function warmup() {
    const list = due().sort((a, b) => store.cards[a].due - store.cards[b].due).slice(0, 6);
    if (!list.length) return show(el("h1", { text: "Nothing to warm up yet" }), el("p", { text: "Questions from your lessons come back here after 1 day, then 3, 7, 16 and 35 days. That spacing helps you remember them." }), el("a", { class: "btn main-btn", href: nextStep().link, text: nextStep().text }));
    let at = 0, right = 0;
    const step = () => {
      const s = QUESTIONS[list[at]];
      const forward = el("button", { class: "main-btn", hidden: "", text: at + 1 < list.length ? "Next" : "Finish", onclick: () => {
        if (++at < list.length) return step();
        show(el("h1", { text: `${right} of ${list.length} from memory` }), el("p", { text: right === list.length ? "All of them. They'll come back after a longer break." : "The ones you missed come back tomorrow. Finding them hard is part of how it sticks." }),
          el("a", { class: "btn main-btn", href: nextStep().link, text: nextStep().text }));
      } });
      show(el("p", { class: "soft small", text: `Warm-up ${at + 1} of ${list.length}. From lesson ${s.lesson.id}.` }),
        s.fig ? example(s) : null, ...question(s, first => {
          store.cards[s.t] = G.reviewCard(store.cards[s.t], first, today());
          if (first) right++;
          practised(); save();
          forward.hidden = false; forward.focus({ preventScroll: true });
        }), forward);
      scrollTo(0, 0);
    };
    step();
  }

  /* ---------- quick read: many real charts, one question each ---------- */
  const STATE_NAMES = { none: "No breakout yet", breakout: "Breakout", pullback: "Pullback", failed: "Failed breakout", late: "Already ran too far" };
  let readingSet = null, shown = new Set(); // days already used, so nobody can answer from memory
  async function reading() {
    const mine = screen;
    show(el("h1", { text: "Quick read" }), el("p", { class: "soft", text: "Loading real charts…" }));
    const rng = G.random(crypto.getRandomValues(new Uint32Array(1))[0]);
    if (shown.size > 9) { readingSet = null; shown = new Set(); } // about 20 days in a month, 10 charts a round
    try {
      for (let tries = 0; !readingSet && tries < 5; tries++) {
        const now = new Date(), month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2 - Math.floor(rng() * 24), 1)).toISOString().slice(0, 7);
        const days = Object.values(await G.fetchDays("monthly", G.pick(rng, Object.keys(G.MARKETS)), month)).map(G.hide);
        const groups = G.readingRounds(days);
        if (Object.values(groups).every(g => g.length > 5)) readingSet = groups;
      }
      if (!readingSet) throw new Error("No charts were found.");
    } catch (err) {
      console.error(err);
      if (mine === screen) show(el("h1", { text: "Couldn't load charts" }), el("p", { text: "Check your connection and try again." }), el("button", { class: "main-btn", text: "Try again", onclick: route }));
      return;
    }
    if (mine !== screen) return;
    const states = Object.keys(STATE_NAMES), missed = [], TOTAL = 10;
    let at = 0, score = 0;
    // Each kind appears once in random order, then the ones you missed come up more often.
    let queue = states.slice().sort(() => rng() - 0.5);
    const pickCase = state => {
      const fresh = readingSet[state].filter(([bars]) => !shown.has(bars));
      const choice = G.pick(rng, fresh.length ? fresh : readingSet[state]);
      shown.add(choice[0]);
      return choice;
    };
    const step = () => {
      if (!queue.length) queue = missed.length ? [G.pick(rng, missed), G.pick(rng, states)] : [G.pick(rng, states)];
      const state = queue.shift(), [bars, seen] = pickCase(state);
      const chart = el("div", { class: "chart" }), why = el("div", { class: "note", hidden: "", role: "status" });
      const forward = el("button", { class: "main-btn", hidden: "", text: at + 1 < TOTAL ? "Next chart" : "See my score", onclick: () => (++at < TOTAL ? step() : end()) });
      const options = el("div", { class: "options read" }, ...states.map(k => el("button", { text: STATE_NAMES[k], onclick: e => {
        const right = k === state;
        for (const b of options.children) { b.disabled = true; if (b.textContent === STATE_NAMES[state]) b.classList.add("right"); }
        if (right) score++; else { e.currentTarget.classList.add("wrong"); missed.push(state); }
        why.hidden = false; why.textContent = `${right ? "Yes." : `This is “${STATE_NAMES[state].toLowerCase()}”.`} ${G.STATES[state]}.`;
        forward.hidden = false; forward.focus({ preventScroll: true }); forward.scrollIntoView({ block: "nearest" });
      } })));
      show(el("p", { class: "soft small", text: `Chart ${at + 1} of ${TOTAL}. ${score} right so far.` }), chart, el("h2", { style: "margin-top:4px", text: "What do you see now, at the last candle?" }), options, why, forward);
      later(() => Chart.candles(chart, { bars: bars.slice(0, seen + 1), slots: Math.max(seen + 4, 24), height: Math.min(260, innerHeight * 0.34), range: G.openingRange(bars) }));
      scrollTo(0, 0);
    };
    const end = () => {
      store.reads.push({ id: newId(), score }); practised(); save();
      const often = missed.sort((a, b) => missed.filter(x => x === b).length - missed.filter(x => x === a).length)[0];
      const best = Math.max(...store.reads.map(x => x.score));
      show(el("h1", { text: `${score} of ${TOTAL}` }),
        el("p", { text: `${score === best && store.reads.length > 1 ? "That's your best so far. " : ""}${score >= 8 ? "This counts towards your reading skill." : "Reach 8 of 10 to count towards your reading skill. Your eye gets faster with every round."}` }),
        often ? el("p", { class: "note" }, el("b", { text: `Look out for: ${STATE_NAMES[often].toLowerCase()}. ` }), `${G.STATES[often]}.`) : null,
        el("div", { class: "row" }, el("button", { class: "main-btn", text: "Another 10", onclick: route }), el("a", { class: "btn", href: nextStep().link, text: nextStep().text })));
    };
    step();
  }

  function words() {
    show(el("h1", { text: "Words" }), el("dl", { class: "card" }, ...WORDS.flatMap(([w, m]) => [el("dt", { text: w }), el("dd", { text: m })])));
  }

  /* ---------- coming back ---------- */
  /** A calendar file that repeats on the learner's own days and time. No account, no notifications from us. */
  function reminder() {
    const DAYS = [["MO", "Mon"], ["TU", "Tue"], ["WE", "Wed"], ["TH", "Thu"], ["FR", "Fri"], ["SA", "Sat"], ["SU", "Sun"]], chosen = new Set(["MO", "WE", "FR"]);
    const time = el("input", { type: "time", value: "20:00" });
    return el("details", { class: "card" }, el("summary", { text: "Choose when you'll practise" }),
      el("p", { style: "margin-top:10px", text: "People who decide when and where they'll do something are more likely to do it. Ten minutes is enough." }),
      el("div", { class: "row", style: "margin-bottom:12px" }, ...DAYS.map(([id, name]) => el("button", { class: "chip", "aria-pressed": String(chosen.has(id)), text: name, onclick: e => {
        chosen.has(id) ? chosen.delete(id) : chosen.add(id); e.currentTarget.setAttribute("aria-pressed", String(chosen.has(id)));
      } }))),
      el("label", {}, "Time", time),
      el("button", { style: "margin-top:12px", text: "Add to my calendar", onclick: () => {
        if (!chosen.size || !time.value) return;
        store.goal = chosen.size; save();
        // Start on the next chosen day, or some calendars add an extra event today.
        const start = new Date(); do start.setDate(start.getDate() + 1); while (!chosen.has(DAYS[(start.getDay() + 6) % 7][0]));
        const two = n => String(n).padStart(2, "0"), at = `${start.getFullYear()}${two(start.getMonth() + 1)}${two(start.getDate())}T${time.value.replace(":", "")}00`;
        const file = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Day Trading Gym//EN", "BEGIN:VEVENT", `UID:${Date.now()}@day-trading-gym`,
          `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART:${at}`, "DURATION:PT10M", `RRULE:FREQ=WEEKLY;BYDAY=${[...chosen].join(",")};COUNT=${chosen.size * 8}`,
          "SUMMARY:Day Trading Gym, 10 minutes", `DESCRIPTION:${SITE}`, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Day Trading Gym", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
        const link = el("a", { href: URL.createObjectURL(new Blob([file], { type: "text/calendar" })), download: "day-trading-gym.ics" });
        document.body.append(link); link.click(); link.remove();
      } }), el("p", { class: "soft small", style: "margin:8px 0 0", text: "Opens a calendar file with 8 weeks of reminders. Delete the event any time to stop." }));
  }

  /** Example candles from a list of closing prices. */
  function exampleBars(closes) {
    let open = closes[0] - 1;
    return closes.map(c => { const b = [open, Math.max(open, c) + 1, Math.min(open, c) - 1, c]; open = c; return b; });
  }

  function lesson(id, from) {
    const l = LESSONS.find(x => x.id === Number(id));
    if (!l) return home();
    let at = Math.min(Math.max(Number(from) || 1, 1), l.steps.length) - 1;
    if (l.focus) prefetch(l.focus);
    const step = () => {
      const s = l.steps[at], chart = s.fig && example(s);
      const forward = el("button", { class: "main-btn", hidden: "", text: at + 1 < l.steps.length ? "Next" : "Finish lesson",
        onclick: () => { at++; at < l.steps.length ? step() : finish(); } });
      const ask = question(s, () => {
        store.cards[s.t] ||= { box: 0, due: today() + 1 };
        forward.hidden = false; forward.focus({ preventScroll: true }); forward.scrollIntoView({ block: "nearest" });
      });
      show(
        el("p", { class: "soft small", text: `Lesson ${l.id}: ${l.title}` }),
        el("div", { class: "bar", role: "progressbar", "aria-label": "Lesson progress", "aria-valuenow": at + 1, "aria-valuemin": 1, "aria-valuemax": l.steps.length }, el("i", { style: `width:${(at + 1) / l.steps.length * 100}%` })),
        el("h1", { text: s.t }), el("p", { html: s.x }), chart,
        ...ask, forward);
      main.focus({ preventScroll: true }); scrollTo(0, 0);
    };
    const finish = () => {
      store.lessons[l.id] = true; practised(); save();
      const next = LESSONS.find(x => x.id === l.id + 1);
      const plan = l.plan && el("label", {}, "My trading plan", el("textarea", { rows: 6, value: store.plan,
        placeholder: "I trade…\nI risk… per trade\nI stop for the day after…\nI stay out when…", oninput: e => { store.plan = e.target.value; save(); } }));
      show(
        el("h1", { text: l.plan ? "That's the last lesson" : `Lesson ${l.id} done` }),
        plan && el("div", { class: "card" }, plan, el("p", { class: "soft small", text: "Saved as you type. You'll find it on the Progress page." })),
        el("p", { text: !l.focus ? "The questions you just answered will come back tomorrow, so they stay with you."
          : `Now use it on a real past day${l.focus === "mixed" ? "." : `. This drill starts ${{ breakout: "at a breakout", pullback: "at a pullback", failed: "at a failed breakout" }[l.focus]}.`}` }),
        el("div", { class: "row" },
          l.focus ? el("a", { class: "btn main-btn", href: `#/drill/${l.focus}`, text: "Practise it" }) : null,
          l.lab ? el("a", { class: "btn", href: `#/lab/${l.lab}`, text: "Test it in the Lab" }) : null,
          next ? el("a", { class: l.focus ? "btn" : "btn main-btn", href: `#/lesson/${next.id}`, text: `Lesson ${next.id}: ${next.title}` }) : el("a", { class: "btn", href: "#/", text: "See what's left" })),
        store.goal === 3 && (l.id === 1 || l.plan) ? el("div", { style: "margin-top:20px" }, reminder()) : null);
      main.focus({ preventScroll: true }); scrollTo(0, 0);
    };
    step();
  }

  /* ---------- drill ---------- */
  let screen = 0; // changes with every page, so late downloads and animations can tell they're stale

  async function drill(focus, daily) {
    const mine = screen;
    show(el("h1", { text: daily ? `Today's drill, number ${daily}` : "Loading a past day" }), el("p", { class: "soft", text: "Finding a hidden market day…" }));
    let day;
    try { day = await (daily ? dailyDay(daily) : takeDay(focus)); }
    catch (err) {
      if (mine !== screen) return;
      console.error(err);
      return show(el("h1", { text: "Couldn't load prices" }), el("p", { text: typeof DecompressionStream === "undefined" ? "This browser is too old to open the price files. Update it (on an iPhone, that's iOS 16.4 or newer) or use another device." : "Check your connection, then try again. If it keeps failing, a blocker or your network may be stopping data.binance.vision." }),
        el("button", { class: "main-btn", text: "Try again", onclick: route }));
    }
    if (mine !== screen) return;
    if (!daily) prefetch(focus);
    playDay(day, daily, mine);
  }

  function playDay(day, daily, mine) {
    const { bars } = day;
    let seen = daily && store.daily && store.daily.number === daily ? Math.max(day.seen, store.daily.seen) : day.seen, side = null, stop, target, setup = null, scale;
    const range = G.openingRange(bars), chart = el("div", { class: "chart" }), status = el("div", { class: "status" }), panel = el("div");
    const help = () => !daily && store.help;
    const height = Math.round(Math.min(Math.max(innerHeight * 0.42, 230), 420));
    show(daily ? el("p", { class: "soft small", text: `Today's drill, number ${daily}. Everyone gets the same day.` }) : null, chart, status, panel);

    redraws.push(() => { if (panel.isConnected && !playing) draw(); });
    let playing = false;
    const visible = () => bars.slice(0, seen + 1);
    const slots = () => Math.min(Math.max(seen + 14, 36), G.BARS);
    const price = () => bars[seen][3];
    function draw() {
      const lines = side ? [
        { id: "target", kind: "target", price: target, drag: true, text: `target ${target.toFixed(1)}` },
        { id: "stop", kind: "stop", price: stop, drag: true, text: `stop ${stop.toFixed(1)}` }] : [];
      Chart.candles(chart, { bars: visible(), slots: slots(), height, range, scale: side ? scale : undefined, lines,
        onDrag: (id, p, finished) => {
          if (id === "stop") stop = p; else target = p;
          unfinished.delete(id);
          update();
          if (finished) { rescale(); draw(); }
          return { id, drag: true, price: p, text: `${id} ${p.toFixed(1)}` };
        } });
      put(status, el("b", { text: `${G.clock(seen)} New York` }), el("span", { text: `Price ${price().toFixed(1)}` }),
        el("span", { class: "soft", text: `Normal candle: ${G.typical(bars, seen).toFixed(1)} points` }));
    }
    function rescale() {
      const [lo, hi] = Chart.fit(visible(), [stop, target], 0.3);
      scale = [lo, hi];
    }

    function decide() {
      side = null; setup = null;
      chart.classList.remove("planning");
      draw();
      const canWait = seen + 1 <= G.LAST_ENTRY;
      const wait = n => { seen = Math.min(seen + n, G.LAST_ENTRY); if (daily) { store.daily = { number: daily, seen }; save(); } decide(); };
      const choice = (name, sub, onclick, props) => el("button", { onclick, ...props }, el("span", { text: name }), el("small", { text: sub }));
      put(panel,
        store.drills.length < 3 && !daily ? el("p", { class: "note", text: G.read(bars, seen).state === "failed"
          ? "Price closed outside the grey band, then came back inside. If it broke out upward first, a failed breakout goes short. If it broke out downward first, it goes long. You can also wait or skip."
          : "Look at the grey band, the opening range. Did the last candle close above it? Think long. Below it? Think short. Still inside? Wait. The date and market are hidden." }) : "",
        el("div", { class: "choices" },
          choice("Long", "bet it rises", () => plan("long")), choice("Short", "bet it falls", () => plan("short")),
          choice("Wait", canWait ? "next 5 minutes" : "no time left", () => wait(1), canWait ? {} : { disabled: "" }), choice("Skip", "no trade today", skip)),
        el("div", { class: "row" }, canWait ? el("button", { class: "plain", text: "Wait 30 minutes", onclick: () => wait(6) }) : null,
          el("a", { class: "soft small", href: "#/words", target: "_blank", text: "What do these words mean?" })));
    }

    let update = () => {};
    const unfinished = new Set(); // boxes holding text that isn't a price yet, so the trade has to wait
    function plan(which) {
      side = which;
      chart.classList.add("planning");
      const sign = side === "long" ? 1 : -1, gap = Math.max(G.typical(bars, seen) * 1.5, 3 * price() * G.FEE); // never so close that costs block the trade
      stop = G.round(price() - sign * gap, 1); target = G.round(price() + sign * gap, 1);
      rescale(); draw();
      unfinished.clear();
      const field = id => el("input", { type: "text", inputmode: "decimal", autocomplete: "off", id, value: id === "stop" ? stop : target,
        oninput: e => {
          const v = typedPrice(e.target.value);
          unfinished.delete(id);
          if (v === null) unfinished.add(id);
          else { if (id === "stop") stop = v; else target = v; rescale(); draw(); }
          update();
        } });
      const stopBox = field("stop"), targetBox = field("target");
      const numbers = el("p", { class: "numbers" }), live = el("ul", { class: "checks" });
      const missing = () => unfinished.size ? `Type a full price for your ${[...unfinished][0]}, such as ${price().toFixed(0)}.`
        : G.planProblem(bars, seen, side, stop, target) || (setup ? "" : "One thing left: tap one of the buttons under “What do you see on the chart?”");
      const todo = el("p", { class: "todo", role: "status" });
      // The button always works: if something is missing, it says what and shows where.
      const go = el("button", { class: "main-btn", text: "Place trade", onclick: () => {
        if (!missing()) return trade();
        nudge(todo, unfinished.size || G.planProblem(bars, seen, side, stop, target) ? prices : question);
      } });
      const chips = el("div", { class: "row" }, ...Object.entries(G.SETUPS).map(([id, text]) => el("button", { class: "chip", "aria-pressed": "false", text, onclick: e => {
        setup = id;
        for (const c of chips.children) c.setAttribute("aria-pressed", String(c === e.currentTarget));
        update();
      } })));
      const toggle = daily ? null : el("label", { class: "toggle" }, el("input", { type: "checkbox", ...(store.help ? { checked: "" } : {}), onchange: e => { store.help = e.target.checked; save(); update(); } }), "Check my plan as I build it");
      update = () => {
        for (const [box, value] of [[stopBox, stop], [targetBox, target]]) if (box !== document.activeElement && !unfinished.has(box.id)) box.value = value;
        todo.textContent = missing();
        if (unfinished.size || G.planProblem(bars, seen, side, stop, target)) { numbers.textContent = ""; put(live); return; }
        const n = G.planNumbers(bars, seen, side, stop, target);
        numbers.textContent = `Risk $100 to make $${Math.round(n.reward * 100)} (${n.reward.toFixed(1)}R). Costs about $${Math.round(n.cost * 100)}. Position about $${n.position.toLocaleString("en-US")}.`;
        put(live, ...(help() && setup ? G.checkPlan(bars, seen, side, stop, target, setup).map(c => el("li", { class: c.ok ? "ok" : "no" }, icon(c.ok), el("span", { text: c.title }))) : []));
      };
      const prices = el("div", { class: "prices" }, el("label", {}, "Stop", stopBox), el("label", {}, "Target", targetBox));
      const question = el("fieldset", {}, el("legend", { text: "What do you see on the chart? Choose one." }), chips);
      put(panel,
        el("div", { class: "plan" },
          el("div", {},
            el("p", { text: store.drills.length < 3 && !daily ? `Going ${side}. Drag the stop to where you'd be wrong. ${G.read(bars, seen).state === "failed" ? `Just past the day's ${side === "long" ? "lowest" : "highest"} price is a common place.` : `The ${side === "long" ? "bottom" : "top"} of the grey band is a common place.`} Then drag the target until you could make at least 1.5 times what you risk.` : `Going ${side}. Drag the stop and target on the chart, or type them.` }),
            prices, numbers),
          el("div", {},
            question, live, toggle)),
        todo, el("div", { class: "row" }, go, el("button", { text: "Back", onclick: decide })));
      update();
      focusOn(panel.querySelector("p"));
    }

    function skip() {
      put(panel,
        el("fieldset", {}, el("legend", { text: "Why are you skipping?" }),
          el("div", { class: "row" }, ...Object.entries(G.SKIPS).map(([id, text]) => el("button", { class: "chip", text, onclick: () => {
            const checks = G.checkSkip(bars, seen, id);
            const d = keep({ action: "skip", reason: id, checks, help: false });
            result(day, d, null, [], chart, status, panel, height);
          } })))),
        el("button", { text: "Back", onclick: decide }));
      focusOn(panel.querySelector("legend"));
    }

    async function trade() {
      chart.classList.remove("planning");
      const checks = G.checkPlan(bars, seen, side, stop, target, setup);
      const out = G.simulate(bars, seen, side, stop, target);
      const lines = [{ kind: "target", price: target, text: "target" }, { kind: "stop", price: stop, text: "stop" }, { kind: "entry", price: out.entry, text: "entry" }];
      const record = { action: side, setup, stop, target, checks, help: help(), filled: out.filled,
        ...(out.filled ? { how: out.how, net: G.round(out.net, 4), gross: G.round(out.gross, 4), cost: G.round(out.cost, 4) } : {}) };
      const d = keep(record); // saved before the day plays out, so leaving early can't undo it
      if (!out.filled) return result(day, d, out, lines, chart, status, panel, height);
      put(panel, el("p", { class: "soft", text: "Playing the rest of the day…" }), el("button", { text: "Jump to the result", onclick: () => { jump = true; } }));
      playing = true;
      let jump = matchMedia("(prefers-reduced-motion: reduce)").matches;
      for (let i = seen + 1; i <= out.exitBar && !jump; i++) {
        const part = bars.slice(0, i + 1);
        Chart.candles(chart, { bars: part, slots: Math.max(roomy(i + 1), slots()), height, range, scale: Chart.fit(part, [stop, target]), lines, mark: seen });
        await new Promise(done => setTimeout(done, 55));
        if (mine !== screen) return;
      }
      result(day, d, out, lines, chart, status, panel, height);
    }

    function keep(record) {
      const full = { ...record, id: newId(), market: day.market, date: day.date, at: seen, daily: daily || undefined, focus: day.focus, played: G.isoDay(Date.now()) };
      if (!daily || !store.drills.some(d => d.daily === daily)) {
        store.drills.push(full); practised();
        // Help fades: after three clean plans with live checks, they switch off once.
        if (store.help && !store.faded && store.drills.filter(x => x.help && x.checks.every(c => c.ok)).length >= 3) { store.help = false; store.faded = true; }
        save();
      }
      return full;
    }
    decide();
  }

  function result(day, d, out, lines, chart, status, panel, height, replay = 0) {
    const { bars } = day, skipped = d.action === "skip";
    const upto = skipped || !out || !out.filled ? bars.length : out.exitBar + 1;
    redraws = []; later(() => Chart.candles(chart, { bars: bars.slice(0, upto), slots: roomy(upto), height, range: G.openingRange(bars), lines, mark: d.at }));
    put(status, el("b", { text: `This was ${G.MARKETS[d.market]} on ${new Date(d.date + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` }));
    const passed = d.checks.filter(c => c.ok).length, good = passed === d.checks.length;
    const won = d.net > 0;
    const how = { stop: "Your stop was hit", target: "Your target was hit", close: "Closed at 16:00" }[d.how];
    const costs = d.filled ? Math.round(d.gross * 100) - Math.round(d.net * 100) : 0;
    const headline = skipped ? (good ? "Fair skip" : "Look at that skip again")
      : !d.filled ? "Your order didn't fill"
        : good ? (won ? "Good plan, and it won" : "Good plan, and it lost") : (won ? "Weak plan that got lucky" : "Weak plan, and it lost");
    const meaning = skipped ? "Judge a skip by what you could see then, not by what price did next."
      : !d.filled ? "Price jumped past your stop or target before you could get in. It costs nothing."
        : good && !won ? "This happens a lot. Good plans still lose, so don't change the plan because of one trade."
          : !good && won ? "Don't learn from the money here. Learn from the check you missed."
            : good ? "Nice. One win doesn't prove the setup works, so keep the habit and not the excitement." : "Fix the plan first. The result comes second.";
    const miss = d.checks.find(c => !c.ok), lessonFor = c => (c.wrongWay ? { failed: 7, pullback: 6 }[d.setup] || 3 : HELP[c.id][1]);
    const s = G.summary(store.drills);
    const share = `Day Trading Gym ${d.daily ? `#${d.daily}` : "drill"}\nPlan ${d.checks.map(c => c.ok ? "🟩" : "🟥").join("")} ${passed}/${d.checks.length}\n${skipped ? "Skipped" : d.filled ? `${d.action === "long" ? "Long" : "Short"} ${signed(d.net)}` : "Not filled"}`;
    put(panel,
      el("h1", { text: headline }), el("p", { text: meaning }),
      el("div", { class: "verdict" },
        el("div", {}, "Result", el("strong", { text: d.filled ? money(d.net) : "$0" }), el("span", { class: "soft small", text: d.filled ? `${how}. ${money(d.gross)} from the trade, $${costs} costs.` : "No trade, no cost." })),
        el("div", {}, "Plan", el("strong", { text: `${passed} of ${d.checks.length}` }), el("span", { class: "soft small", text: skipped ? "Your reason, checked against the chart." : "Judged only on what you could see." }))),
      el("ul", { class: "checks" }, ...d.checks.map(c => el("li", { class: c.ok ? "ok" : "no" }, icon(c.ok), el("span", {}, el("b", { text: c.title }), el("br"), el("span", { class: "soft", text: c.text }))))),
      miss ? el("p", { class: "note" }, el("b", { text: "Next time: " }), (miss.wrongWay ? "You read the chart well. Now match the direction to it." : HELP[miss.id][0]) + " ", el("a", { href: `#/lesson/${lessonFor(miss)}`, text: `Lesson ${lessonFor(miss)}` })) : null,
      el("div", { class: "row" },
        el("button", { class: "main-btn", text: d.daily ? "Practise more" : "Next drill", onclick: () => go(d.daily ? "#/practice" : `#/drill/${d.focus || "mixed"}`) }),
        el("button", { text: "Share", onclick: e => shareText(share, e.currentTarget) }),
        el("a", { class: "btn", href: "#/progress", text: "Progress" })),
      replay ? null : el("p", { class: "soft small", style: "margin-top:12px", text: d.help ? (store.help ? "Live checks were on, so this doesn't count towards your streak yet. After three clean plans they switch off and it starts counting."
        : "Three clean plans with help. Live checks are now off, so from here it's all you. You can turn them back on any time.")
        : `Clean plans in a row: ${s.streak}. Best: ${s.best}.` }));
    focusOn(panel.querySelector("h1"));
    scrollTo({ top: 0 });
  }

  async function shareText(text, button) {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ text, url: SITE }); } catch { /* closed */ }
      return;
    }
    copy(`${text}\n${SITE}`, button);
  }
  async function copy(text, button) {
    const before = button.textContent;
    try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { button.textContent = "Couldn't copy"; }
    setTimeout(() => { button.textContent = before; }, 1600);
  }

  /* ---------- lab ---------- */
  let year = null; // the downloaded days, kept while the page is open
  async function loadYear(onPart) {
    if (year) return year;
    const now = new Date(), months = [];
    for (let k = 1; k <= 12; k++) months.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1)).toISOString().slice(0, 7));
    let done = 0;
    const parts = await Promise.all(months.map(async m => { const days = await G.fetchDays("monthly", "BTCUSDT", m); onPart(++done, months.length); return days; }));
    const all = Object.entries(Object.assign({}, ...parts)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([d, b]) => [d, G.hide(b)]);
    if (all.length < 30) throw new Error("Too few days were found.");
    return (year = all);
  }

  function lab(first) {
    const mine = screen, options = (list, chosen) => list.map(([v, t]) => el("option", { value: v, text: t, ...(String(v) === String(chosen) ? { selected: "" } : {}) }));
    const setup = el("select", {}, ...options([["breakout", "Breakout"], ["pullback", "Pullback"], ["failed", "Failed breakout"]], first || "breakout"));
    const reward = el("select", {}, ...options([[1.5, "1.5 times the risk"], [2, "2 times the risk"], [3, "3 times the risk"], [5, "5 times the risk"]], 2));
    const fee = el("select", {}, ...options([[0.0005, "0.05% each way"], [0.001, "0.10% each way"], [0.0002, "0.02% each way"]], 0.0005));
    const out = el("div", { "aria-live": "polite" });
    let guess = null, busy = false;
    const guesses = el("div", { class: "row" }, ...["Makes money", "Loses money", "Too close to call"].map(text => el("button", { class: "chip", "aria-pressed": "false", text, onclick: e => {
      guess = text; todo.textContent = "";
      for (const c of guesses.children) c.setAttribute("aria-pressed", String(c === e.currentTarget));
    } })));
    const todo = el("p", { class: "todo", role: "status" });
    const run = async () => {
      if (busy) return;
      if (!guess) { todo.textContent = "Tap your guess first."; return nudge(todo, guesses); }
      button.disabled = busy = true;
      try {
        if (!year) put(out, el("p", { class: "soft", text: "Downloading a year of prices, about 6 MB…" }));
        const days = await loadYear((n, all) => { if (mine === screen) put(out, el("p", { class: "soft", text: `Downloading a year of prices: ${n} of ${all} months…` })); });
        if (mine === screen) report(days);
      } catch (err) {
        console.error(err);
        if (mine === screen) put(out, el("p", { text: "Couldn't download the prices. Check your connection and try again." }));
      }
      busy = false; button.disabled = false;
    };
    const button = el("button", { class: "main-btn", text: "Run the test", onclick: run });
    for (const box of [setup, reward, fee]) box.onchange = () => { guess = null; for (const c of guesses.children) c.setAttribute("aria-pressed", "false"); put(out); };
    show(el("h1", { text: "Test a strategy" }),
      el("p", { text: "Run a setup from the course on every weekday of the last 12 months of Bitcoin prices. You see every trade it would have taken, not only the winners." }),
      el("div", { class: "controls" }, el("label", {}, "Setup", setup), el("label", {}, "Target", reward), el("label", {}, "Costs", fee)),
      el("fieldset", {}, el("legend", { text: "Guess first: what will it do after costs?" }), guesses), todo, button, el("div", { style: "height:16px" }), out);

    function report(days) {
      const o = { setup: setup.value, reward: Number(reward.value), fee: Number(fee.value) };
      const trades = G.testRule(days, o);
      if (trades.length < 2) return put(out, el("p", { text: "This setup didn't appear often enough to test." }));
      const net = trades.map(t => t.net), l = G.likely(net), rng = G.random(7);
      const coin = Array.from({ length: 200 }, () => { const v = G.testRule(days, { ...o, flip: rng }); return v.reduce((a, t) => a + t.net, 0) / v.length; });
      const beat = Math.round(coin.filter(c => l.mean > c).length / coin.length * 100);
      const verdict = l.high < 0 ? "This setup clearly lost money." : l.low > 0 ? "This setup made money in this test."
        : `This setup averaged a small ${l.mean < 0 ? "loss" : "gain"}, too close to zero to call.`;
      const truth = l.high < 0 ? "Loses money" : l.low > 0 ? "Makes money" : "Too close to call";
      const chart = el("div", { class: "chart" });
      put(out,
        guess ? el("p", { class: "note", text: guess === truth ? "Your guess was right." : `You guessed “${guess.toLowerCase()}”. That surprise is worth remembering.` }) : "",
        el("h2", { style: "margin-top:0", text: verdict }),
        el("p", { text: `The true average is probably between ${signed(l.low, 2)} and ${signed(l.high, 2)} per trade. Picking long or short by coin flip at the same moments did worse in ${beat}% of 200 tries.${l.low > 0 ? " One good year can still be luck, and trying many settings makes luck more likely." : ""}` }),
        el("div", { class: "tiles" }, ...[[net.length, "trades"], [Math.round(net.filter(v => v > 0).length / net.length * 100) + "%", "won"], [signed(l.mean, 2), "average, after costs"], [signed(net.reduce((a, b) => a + b, 0)), "total, after costs"]]
          .map(([v, t]) => el("div", {}, el("strong", { text: v }), t))),
        chart,
        el("details", {}, el("summary", { text: "See every trade" }), el("div", { class: "scroll" }, el("table", {}, el("tr", {}, ...["Date", "Before costs", "After costs"].map(t => el("th", { text: t }))),
          ...trades.map(t => el("tr", {}, el("td", { text: t.date }), el("td", { text: signed(t.gross, 2) }), el("td", { text: signed(t.net, 2) })))))),
        el("p", { class: "soft small", style: "margin-top:12px", text: "One trade a day at most, the first time the setup appears before 14:00. Stops: far side of the range for breakouts, middle of the range for pullbacks, just at the day's extreme for failed breakouts. Bitcoin only, so stocks may differ." }));
      redraws = []; later(() => Chart.totals(chart, [{ name: "Before costs", cls: "a", values: trades.map(t => t.gross) }, { name: "After costs", cls: "b", values: net }]));
    }
  }

  /* ---------- progress ---------- */
  function coachPrompt() {
    const s = G.summary(store.drills);
    const recent = store.drills.slice(-8).map(d => d.action === "skip" ? `skip (${G.SKIPS[d.reason]}), ${d.checks[0].ok ? "reason matched" : "reason didn't match"}`
      : `${d.action}, ${G.SETUPS[d.setup].toLowerCase()}, ${d.filled ? signed(d.net, 2) : "not filled"}, missed: ${d.checks.filter(c => !c.ok).map(c => NAMES[c.id].toLowerCase()).join("; ") || "nothing"}`);
    return `You're my day trading practice coach. I'm a beginner using Day Trading Gym, where I trade hidden past days with no real money. Plan checks measure planning, not profit.

${plural(s.drills, "drill")}, ${plural(s.trades, "trade")}, ${plural(s.skips, "skip")}. Clean plan streak ${s.streak}, best ${s.best}.
Missed checks in the last 10 drills: ${s.missed.map(([k, n]) => `${NAMES[k]} ${n}`).join(", ") || "none"}.
Latest drills, oldest first:
${recent.map((r, i) => `Drill ${s.drills - recent.length + i + 1}: ${r}`).join("\n")}

In plain words and under 200 words: tell me the one habit to fix first and why, show how to fix it with a small example, and set a goal for my next 5 drills. Then ask me one question to check I understood. Don't promise profit or tell me what to trade with real money.`;
  }

  function progress() {
    const s = G.summary(store.drills), trades = store.drills.filter(d => d.filled);
    if (!s.drills) return show(el("h1", { text: "Your progress" }), el("p", { text: "Nothing here yet. Play one drill and you'll see your habits." }), el("a", { class: "btn main-btn", href: "#/drill/mixed", text: "Start a drill" }));
    const chart = trades.length > 1 ? el("div", { class: "chart" }) : null;
    const prompt = coachPrompt(), top = s.missed[0];
    show(
      el("h1", { text: "Your progress" }),
      el("div", { class: "tiles" }, ...[[s.drills, "drills"], [`${s.streak} / ${s.best}`, "clean streak now / best"], [`${s.wins} of ${s.trades}`, "trades won"], [signed(s.total), "total after costs"]]
        .map(([v, t]) => el("div", {}, el("strong", { text: v }), t))),
      top ? el("div", { class: "card" }, el("b", { text: `Work on this first: ${NAMES[top[0]].toLowerCase()}` }), el("p", { style: "margin:6px 0 0", text: `Missed in ${top[1]} of your last ${plural(Math.min(s.drills, 10), "drill")}. ${HELP[top[0]][0]}` }), el("a", { href: `#/lesson/${HELP[top[0]][1]}`, text: `Lesson ${HELP[top[0]][1]}` }))
        : el("div", { class: "card" }, el("b", { text: "No missed checks so far." }), " Turn off live checks if they're still on."),
      s.missed.length > 1 ? el("table", { style: "margin-bottom:14px" }, el("tr", {}, el("th", { text: "Missed check" }), el("th", { text: "In your last 10 drills" })), ...s.missed.map(([k, n]) => el("tr", {}, el("td", { text: NAMES[k] }), el("td", { text: n })))) : null,
      el("div", { class: "card" }, el("b", { text: "Get coached by Claude" }), el("p", { style: "margin:6px 0 12px", text: "Sends your drill summary to Claude and asks for one habit to fix. You can read it before you send it." }),
        el("div", { class: "row" }, el("a", { class: "btn main-btn", target: "_blank", rel: "noopener", href: "https://claude.ai/new?q=" + encodeURIComponent(prompt), text: "Open in Claude" }),
          el("button", { text: "Copy the message", onclick: e => copy(prompt, e.currentTarget) }))),
      chart, el("p", { class: "soft small", text: s.trades < 100 ? "Your practice profit or loss doesn't mean anything yet. It takes hundreds of trades to say much." : `Average ${signed(s.average.mean, 2)} per trade, likely between ${signed(s.average.low, 2)} and ${signed(s.average.high, 2)}. Telling a small edge from luck can take 1,000 trades or more.` }),
      el("h2", { text: "Skills" }), skillList(allSkills()), el("div", { style: "height:14px" }), reminder(),
      store.plan ? el("div", { class: "card" }, el("b", { text: "My trading plan" }), el("p", { style: "white-space:pre-wrap;margin:6px 0 0", text: store.plan })) : null,
      el("details", {}, el("summary", { text: "All drills" }), el("div", { class: "scroll" }, el("table", {}, el("tr", {}, ...["", "Played", "Choice", "Setup", "Result", "Missed"].map(t => el("th", { text: t }))),
        ...store.drills.map((d, i) => el("tr", {}, el("td", {}, el("a", { href: `#/replay/${i + 1}`, text: `See ${i + 1}` })), el("td", { text: d.played }), el("td", { text: d.action }), el("td", { text: d.setup ? G.SETUPS[d.setup] : "" }), el("td", { text: d.filled ? signed(d.net, 2) : "none" }), el("td", { text: d.checks.filter(c => !c.ok).map(c => c.title.toLowerCase()).join(", ") || "nothing" }))).reverse()))),
      reset());
    if (chart) later(() => Chart.totals(chart, [{ name: "After costs", cls: "a", values: trades.map(t => t.net) }], 180));
  }
  /** Show a past drill again, exactly as it was. Claude opens this page instead of drawing charts itself. */
  async function replay(number) {
    const mine = screen, d = store.drills[number - 1];
    if (!d) return progress();
    show(el("h1", { text: `Drill ${number}` }), el("p", { class: "soft", text: "Loading that day…" }));
    let bars;
    try { bars = G.hide((await G.fetchDays("daily", d.market, d.date))[d.date]); }
    catch (err) {
      console.error(err);
      if (mine === screen) show(el("h1", { text: "Couldn't load that day" }), el("p", { text: "Check your connection and try again." }), el("button", { class: "main-btn", text: "Try again", onclick: route }));
      return;
    }
    if (mine !== screen) return;
    const chart = el("div", { class: "chart" }), status = el("div", { class: "status" }), panel = el("div"), skipped = d.action === "skip";
    const out = skipped ? null : G.simulate(bars, d.at, d.action, d.stop, d.target);
    const lines = skipped ? [] : [{ kind: "target", price: d.target, text: "target" }, { kind: "stop", price: d.stop, text: "stop" }, { kind: "entry", price: out.entry, text: "entry" }];
    show(el("p", { class: "soft small", text: `Drill ${number} of ${store.drills.length}, played ${d.played}${skipped ? "" : `. You went ${d.action}: ${G.SETUPS[d.setup].toLowerCase()}`}.` }), chart, status, panel);
    result({ bars }, d, out, lines, chart, status, panel, Math.round(Math.min(Math.max(innerHeight * 0.42, 230), 420)), number);
  }
  function reset() {
    return el("button", { class: "plain", text: "Delete my progress", onclick: () => {
      if (!confirm("Delete all your lessons, drills and your trading plan? This can't be undone.")) return;
      store = { ...blank(), savedAt: Date.now(), resetAt: Date.now() }; save(); go("#/");
    } });
  }

  /* ---------- pages ---------- */
  function daily() {
    const number = dailyNumber(), old = store.drills.find(d => d.daily === number);
    if (!old) return drill("mixed", number);
    show(el("h1", { text: `You've played today's drill` }), el("p", { text: `Number ${number}: plan ${old.checks.filter(c => c.ok).length} of ${old.checks.length}, ${old.filled ? signed(old.net) : "no trade"}. A new one comes tomorrow (midnight UTC).` }),
      el("a", { class: "btn main-btn", href: "#/drill/mixed", text: "Practise more" }));
  }
  function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
  function route() {
    screen++;
    const [page = "", arg, more] = location.hash.replace(/^#\/?/, "").split("/");
    const tab = { "": "#/", lesson: "#/", daily: "#/practice", drill: "#/practice", practice: "#/practice", read: "#/practice", warmup: "#/practice", lab: "#/lab", progress: "#/progress", replay: "#/progress" }[page] || "#/";
    for (const a of document.querySelectorAll("nav a")) a.getAttribute("href") === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    document.title = `${{ lesson: `Lesson ${arg}`, drill: "Drill", daily: "Today's drill", practice: "Practice", read: "Quick read", warmup: "Warm-up", words: "Words", lab: "Lab", progress: "Progress", replay: `Drill ${arg}` }[page] || "Course"} | Day Trading Gym`;
    scrollTo(0, 0);
    const focus = ["breakout", "pullback", "failed", "mixed"].includes(arg) ? arg : "mixed";
    ({ lesson: () => lesson(arg, more), replay: () => replay(Number(arg)), drill: () => drill(focus), daily, practice, read: reading, warmup, words, finish: finishPage, lab: () => lab(arg), progress }[page] || home)();
  }
  addEventListener("hashchange", route);
  load().then(route);
})();
