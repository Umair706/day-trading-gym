"""Do the plan checks predict winning trades? Run setup first, then this file.

Makes 120 random plans on every downloaded day and compares plans that pass every
check with plans that don't. Ranges come from resampling whole days, because plans
made on the same day aren't independent.
"""
import random
import statistics
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1] / "plugins/trading-gym/engine"))
import gym

rng = random.Random(5)
plans = []  # (day, passed every check, result before costs, result after costs)
for day, bars in gym.need_days().items():
    bars = gym.scaled(bars, 1000 / bars[0][0])
    for _ in range(120):
        seen, side = rng.randint(3, 60), rng.choice(["long", "short"])
        price, sign = bars[seen][3], 1 if side == "long" else -1
        risk = max(rng.uniform(0.5, 6) * gym.typical_candle(bars, seen), 1.01)
        stop, target = price - sign * risk, price + sign * rng.uniform(0.5, 6) * risk
        result = gym.simulate(bars, seen, side, stop, target)
        if result["filled"]:
            passed = all(ok for _, ok, _ in gym.review(bars, seen, side, stop, target))
            plans.append((day, passed, result["gross_r"], result["net_r"]))


def average(rows, column):
    days = {}
    for row in rows:
        days.setdefault(row[0], []).append(row[column])
    totals = [(sum(v), len(v)) for v in days.values()]
    samples = []
    for _ in range(1000):
        pick = rng.choices(totals, k=len(totals))
        samples.append(sum(t for t, _ in pick) / sum(n for _, n in pick))
    samples.sort()
    mean = statistics.mean(row[column] for row in rows)
    return f"{mean:+.2f}R ({samples[25]:+.2f} to {samples[975]:+.2f})"


for name, wanted in (("Passed every check", True), ("Failed at least one", False)):
    rows = [p for p in plans if p[1] == wanted]
    print(f"{name}: {len(rows)} plans, before costs {average(rows, 2)}, after costs {average(rows, 3)}")
