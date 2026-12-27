/* Do the plan checks predict winning trades?
   Run with: node research/plan_checks_test.js
   Downloads 12 months of Bitcoin prices, makes 120 random plans a day and compares plans
   that pass every check with plans that don't. Ranges come from resampling whole days,
   because plans made on the same day aren't independent. */
"use strict";
const G = require("../plugins/trading-gym/app/engine.js");

async function main() {
  const now = new Date(), months = [];
  for (let k = 1; k <= 12; k++) months.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1)).toISOString().slice(0, 7));
  const days = Object.values(Object.assign({}, ...await Promise.all(months.map(m => G.fetchDays("monthly", "BTCUSDT", m))))).map(G.hide);
  const rng = G.random(5), groups = { "Passed every check": [], "Missed at least one": [] };
  for (const bars of days) {
    const today = { "Passed every check": [], "Missed at least one": [] };
    for (let k = 0; k < 120; k++) {
      const seen = 3 + Math.floor(rng() * 58), side = rng() < 0.5 ? "long" : "short", sign = side === "long" ? 1 : -1;
      const price = bars[seen][3], risk = Math.max((0.5 + rng() * 5.5) * G.typical(bars, seen), 1.01);
      const stop = price - sign * risk, target = price + sign * (0.5 + rng() * 5.5) * risk, state = G.read(bars, seen).state;
      const setup = state === "none" ? "other" : state === "late" ? "breakout" : state;
      const result = G.simulate(bars, seen, side, stop, target);
      if (result.filled) today[G.checkPlan(bars, seen, side, stop, target, setup).every(c => c.ok) ? "Passed every check" : "Missed at least one"].push(result);
    }
    for (const name in today) if (today[name].length) groups[name].push(today[name]);
  }
  const average = (list, field) => {
    const sums = list.map(day => [day.reduce((a, r) => a + r[field], 0), day.length]);
    const of = pick => pick.reduce((a, [s]) => a + s, 0) / pick.reduce((a, [, n]) => a + n, 0);
    const samples = Array.from({ length: 1000 }, () => of(sums.map(() => G.pick(rng, sums)))).sort((a, b) => a - b);
    return `${of(sums).toFixed(2)}R (${samples[25].toFixed(2)} to ${samples[975].toFixed(2)})`;
  };
  console.log(`${days.length} days, ${months[11]} to ${months[0]}`);
  for (const [name, list] of Object.entries(groups)) console.log(`${name}: ${list.flat().length} plans, before costs ${average(list, "gross")}, after costs ${average(list, "net")}`);
}
main();
