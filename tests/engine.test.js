"use strict";
const test = require("node:test"), assert = require("node:assert"), zlib = require("node:zlib");
const G = require("../plugins/trading-gym/app/engine.js"), LESSONS = require("../plugins/trading-gym/app/lessons.js");

const flat = (n = G.BARS, p = 100) => Array.from({ length: n }, () => [p, p + 1, p - 1, p]);
/** Quiet range of 99 to 101, then the given closing prices, one per candle. */
const day = (...closes) => {
  const bars = flat(3); let open = 100;
  for (const c of closes) { bars.push([open, Math.max(open, c) + 0.2, Math.min(open, c) - 0.2, c]); open = c; }
  while (bars.length < G.BARS) bars.push([open, open + 0.5, open - 0.5, open]);
  return bars;
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test("targets and stops fill at the right price, both ways", () => {
  const bars = flat();
  bars[12] = [100, 111, 99.5, 110];
  let r = G.simulate(bars, 10, "long", 95, 110, 0);
  assert.deepEqual([r.how, r.net, r.exitBar, r.best], ["target", 2, 12, 2]);
  bars[12] = [100, 100.5, 89, 90];
  r = G.simulate(bars, 10, "short", 105, 90, 0);
  assert.deepEqual([r.how, r.net], ["target", 2]);
});

test("the stop counts first when one candle touches both", () => {
  const bars = flat(); bars[12] = [100, 120, 80, 100];
  for (const [side, stop, target] of [["long", 95, 110], ["short", 105, 90]]) {
    const r = G.simulate(bars, 10, side, stop, target, 0);
    assert.deepEqual([r.how, r.net, r.worst], ["stop", -1, -1]);
  }
});

test("a gap past the stop fills worse, and costs are charged both ways", () => {
  const bars = flat(); bars[12] = [90, 91, 89, 90];
  assert.equal(G.simulate(bars, 10, "long", 95, 110, 0).net, -2);
  const r = G.simulate(flat(), 10, "long", 95, 110, 0.001);
  assert.equal(r.how, "close"); near(r.cost, 200 * 0.001 / 5); near(r.net, -r.cost);
  bars[11] = [94, 95, 93, 94];
  assert.equal(G.simulate(bars, 10, "long", 95, 110).filled, false);
});

test("the chart is read correctly", () => {
  const states = (...closes) => G.read(day(...closes), 2 + closes.length);
  assert.equal(states(100.5).state, "none");
  assert.equal(states(101.5).state, "breakout");
  assert.equal(states(101.5, 104, 101.8).state, "pullback");
  assert.equal(states(101.5, 100.5).state, "failed");
  assert.equal(states(104).state, "late");
  assert.deepEqual([states(98.5).state, states(98.5).up], ["breakout", false]);
  assert.equal(states(98.5, 101.5).up, true); // the latest breakout wins
  assert.equal(states(102.2, 100, 99.5, 101.3).state, "breakout"); // it went back inside, so this isn't a pullback
});

test("nothing shown or judged before the decision depends on later candles", () => {
  for (let seed = 0; seed < 60; seed++) {
    const rng = G.random(seed), closes = Array.from({ length: 70 }, () => 100 + (rng() - 0.5) * 8);
    const bars = day(...closes);
    for (const focus of ["mixed", "breakout", "pullback", "failed", "late"]) {
      const seen = G.startBar(bars, focus, G.random(seed));
      if (seen < 0) continue;
      const other = bars.map((b, i) => (i > seen ? [5, 900, 1, 50] : b));
      assert.equal(G.startBar(other, focus, G.random(seed)), seen);
      assert.deepEqual(G.read(other, seen), G.read(bars, seen));
      assert.equal(G.typical(other, seen), G.typical(bars, seen));
      assert.deepEqual(G.checkPlan(other, seen, "long", 95, 110, "breakout"), G.checkPlan(bars, seen, "long", 95, 110, "breakout"));
      assert.equal(G.clearCase(other, seen), G.clearCase(bars, seen));
    }
  }
});

test("plan checks name the right mistakes", () => {
  const missed = (bars, seen, ...plan) => G.checkPlan(bars, seen, ...plan).filter(c => !c.ok).map(c => c.id);
  const up = day(101.5), back = day(101.5, 104, 101.8), failed = day(101.5, 100.5);
  assert.deepEqual(missed(up, 3, "long", 98.9, 106.7, "breakout"), []);
  assert.deepEqual(missed(up, 3, "short", 104, 95, "breakout"), ["setup"]);
  assert.deepEqual(missed(back, 5, "long", 98.9, 108, "pullback"), []);
  assert.deepEqual(missed(failed, 4, "short", 103, 95, "failed"), []);
  assert.deepEqual(missed(failed, 4, "long", 98, 105, "failed"), ["setup"]);
  assert.deepEqual(missed(day(104), 3, "long", 98.9, 115, "breakout"), ["chase"]);
  assert.deepEqual(missed(up, 3, "long", 101.2, 101.7, "breakout"), ["room", "reward", "cost"]);
  assert.deepEqual(missed(up, 3, "long", 98.9, 140, "breakout"), ["reward"]);
  assert.deepEqual(missed(up, 3, "long", 98.9, 106.7, "other"), ["setup"]);
});

test("the right setup in the wrong direction gets its own advice", () => {
  const setup = (bars, seen, ...plan) => G.checkPlan(bars, seen, ...plan)[0];
  assert.match(setup(day(101.5, 100.5), 4, "long", 98, 105, "failed").text, /wrong direction.*goes short/);
  assert.match(setup(day(98.5), 3, "long", 97, 105, "breakout").text, /wrong direction.*goes short/);
  for (const c of [setup(day(101.5), 3, "long", 98.9, 107, "pullback"), setup(day(100.5), 3, "long", 98.9, 107, "breakout"), setup(day(101.5), 3, "short", 104, 95, "other")]) {
    assert.equal(c.ok, false); assert.equal(c.wrongWay, undefined);
  }
});

test("impossible plans are refused", () => {
  const bars = day(101.5);
  assert.match(G.planProblem(bars, 3, "long", 102, 110), /below/);
  assert.match(G.planProblem(bars, 3, "short", 100, 90), /above/);
  assert.match(G.planProblem(bars, 3, "long", 101.45, 110), /costs/);
  assert.match(G.planProblem(bars, 3, "long", NaN, 110), /Set a stop/);
  assert.equal(G.planProblem(bars, 3, "long", 99, 110), null);
});

test("skips are judged by their reason", () => {
  assert.equal(G.checkSkip(day(100.5), 3, "none")[0].ok, true);
  assert.equal(G.checkSkip(day(101.5), 3, "none")[0].ok, false);
  for (const reason of ["unsure", "noplan"]) assert.equal(G.checkSkip(day(101.5), 3, reason)[0].ok, true);
});

test("streaks ignore live help and unsure skips, and skills need clean plans", () => {
  const d = (ok, more = {}) => ({ action: "long", setup: "breakout", filled: true, net: 1, cost: 0.1, help: false, checks: [{ id: "room", ok }], ...more });
  const s = G.summary([d(true), d(true), d(false, { help: true }), d(true, { action: "skip", reason: "unsure" }), d(true), d(false), d(true)]);
  assert.deepEqual([s.streak, s.best, s.missed], [1, 3, [["room", 2]]]);
  const skills = Object.fromEntries(G.skills([d(true), d(true, { help: true }), d(false), d(true, { action: "skip", reason: "none", setup: undefined })], [8, 7, 9]).map(k => [k.id, k.done]));
  assert.deepEqual(skills, { read: 2, breakout: 1, pullback: 0, failed: 0, skip: 1 });
});

test("questions come back after longer gaps, and tomorrow when missed", () => {
  let card = { box: 0, due: 10 };
  const gaps = [];
  for (let i = 0; i < 6; i++) { card = G.reviewCard(card, true, 100); gaps.push(card.due - 100); }
  assert.deepEqual(gaps, [3, 7, 16, 35, 35, 35]);
  assert.deepEqual(G.reviewCard(card, false, 100), { box: 0, due: 101 });
});

test("days follow the New York clock and incomplete days are dropped", () => {
  assert.equal(G.sessionStart("2026-01-05"), Date.parse("2026-01-05T14:30:00Z"));
  assert.equal(G.sessionStart("2026-07-06"), Date.parse("2026-07-06T13:30:00Z"));
  const rows = (date, n, unit) => Array.from({ length: n }, (_, i) => `${(G.sessionStart(date) + i * 300e3) * unit},1,2,0.5,1,9`).join("\n");
  for (const unit of [1, 1000]) assert.deepEqual(Object.keys(G.parseDays("open_time,x\n" + [rows("2026-01-05", 78, unit), rows("2026-07-04", 78, unit), rows("2026-07-06", 77, unit)].join("\n"))), ["2026-01-05"]);
});

test("price files unpack", async () => {
  const text = "1,2,3\n".repeat(50), body = zlib.deflateRawSync(text), name = "a.csv";
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(name.length, 26);
  const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(body.length, 20);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt32LE(30 + name.length + body.length, 16);
  const zip = Buffer.concat([local, Buffer.from(name), body, entry, end]);
  assert.equal(await G.unzip(new Uint8Array(zip).buffer), text);
  await assert.rejects(G.unzip(new ArrayBuffer(40)), /damaged/);
});

test("the strategy test takes the setup's side, and a coin flip doesn't", () => {
  const bars = day(101.5); bars[20] = [101.5, 130, 101.4, 128];
  const days = Array.from({ length: 200 }, (_, i) => [String(i), bars]);
  assert.ok(G.testRule(days, { fee: 0 }).every(t => Math.abs(t.net - 2) < 1e-9));
  const wins = G.testRule(days, { fee: 0, flip: G.random(1) }).filter(t => t.net > 0).length;
  assert.ok(wins > 60 && wins < 140);
  const l = G.likely([1, -1, 1, -1]);
  assert.ok(l.low < 0 && l.high > 0);
});

test("every lesson is complete", () => {
  LESSONS.forEach((l, i) => {
    assert.equal(l.id, i + 1);
    assert.ok(l.steps.length >= 2 && l.goal && l.minutes);
    for (const s of l.steps) assert.ok(s.t && s.x && s.q && s.why && s.o[s.a] && new Set(s.o).size === s.o.length, s.t);
  });
  const titles = LESSONS.flatMap(l => l.steps.map(s => s.t));
  assert.equal(new Set(titles).size, titles.length); // titles are the keys for warm-up questions
});
