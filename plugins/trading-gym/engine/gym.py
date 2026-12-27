#!/usr/bin/env python3
"""Trading Gym engine: replays past market days, fills trades and keeps score.

Claude teaches. This file decides every price, fill and score, so results can't
be made up. Python 3.9+ standard library only.
"""
import argparse
import csv
import io
import json
import math
import os
import random
import statistics
import sys
import urllib.error
import urllib.request
import zipfile
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

HOME = Path(os.environ.get("TRADING_GYM_HOME", Path.home() / ".trading-gym"))
SOURCE = "https://data.binance.vision/data/spot/monthly/klines/{s}/5m/{s}-5m-{m}.zip"

BARS_PER_DAY = 78        # 9:30 to 16:00 New York, in 5-minute bars
OPENING_BARS = 3         # opening range = first 15 minutes
LAST_FIRST_DECISION = 30 # ask by 12:00 even if nothing has broken out
LAST_ENTRY = 66          # no new trades after 15:00
WAIT_BARS = 6            # "wait" moves the replay on 30 minutes
MAX_WAITS = 3
FEE_PER_SIDE = 0.0005    # practice assumption: 0.05% of trade value, each way
RISK = 100.0             # every practice trade risks $100 before costs
MIN_REWARD = 1.5
ENOUGH_TRADES = 100


class GymError(Exception):
    """A problem the learner can fix. Shown as a plain message."""


# ---------- data ----------

def last_months(count, today=None):
    d = (today or date.today()).replace(day=1)
    months = []
    for _ in range(count):
        d = (d - timedelta(days=1)).replace(day=1)
        months.append(d.strftime("%Y-%m"))
    return months


def download(count, symbol="BTCUSDT"):
    folder = HOME / "data"
    folder.mkdir(parents=True, exist_ok=True)
    saved, missing = [], []
    for month in last_months(count):
        target = folder / f"{symbol}-5m-{month}.csv"
        if not target.exists():
            try:
                with urllib.request.urlopen(SOURCE.format(s=symbol, m=month), timeout=60) as reply:
                    archive = zipfile.ZipFile(io.BytesIO(reply.read()))
                part = target.with_suffix(".part")
                part.write_bytes(archive.read(archive.namelist()[0]))
                part.replace(target)
            except urllib.error.HTTPError as err:
                if err.code != 404:
                    raise GymError(f"The price download failed (HTTP {err.code}). Try again later.")
                missing.append(month)  # last month may not be published yet
                continue
            except (urllib.error.URLError, zipfile.BadZipFile, TimeoutError) as err:
                raise GymError(f"Could not download prices: {err}")
        saved.append(month)
    return saved, missing


def load_days():
    """Return {date: [(open, high, low, close, volume), ...]} for full weekday sessions."""
    try:
        new_york = ZoneInfo("America/New_York")
    except ZoneInfoNotFoundError:
        raise GymError("Python has no time zone data. Run: python -m pip install tzdata")
    days = {}
    for path in sorted((HOME / "data").glob("*.csv")):
        with open(path, newline="") as handle:
            for row in csv.reader(handle):
                if not row or not row[0].isdigit():
                    continue
                stamp = int(row[0])
                seconds = stamp / (1_000_000 if stamp > 10**14 else 1000)
                t = datetime.fromtimestamp(seconds, timezone.utc).astimezone(new_york)
                slot = (t.hour * 60 + t.minute - 570) // 5
                if t.weekday() < 5 and 0 <= slot < BARS_PER_DAY:
                    days.setdefault(t.date().isoformat(), {})[slot] = tuple(map(float, row[1:6]))
    return {d: [b[i] for i in range(BARS_PER_DAY)] for d, b in sorted(days.items())
            if len(b) == BARS_PER_DAY}


def need_days():
    days = load_days()
    if not days:
        raise GymError("No price data yet. Run setup first.")
    return days


# ---------- market logic ----------

def opening_range(bars):
    first = bars[:OPENING_BARS]
    return max(b[1] for b in first), min(b[2] for b in first)


def first_decision(bars):
    """Index of the last visible bar. Uses only bars up to that point."""
    high, low = opening_range(bars)
    for i in range(OPENING_BARS, LAST_FIRST_DECISION):
        if bars[i][3] > high or bars[i][3] < low:
            return i
    return LAST_FIRST_DECISION - 1


def simulate(bars, seen, side, stop, target, fee=FEE_PER_SIDE):
    """Enter at the next bar's open, then walk forward one bar at a time.

    If one bar touches both the stop and the target, the stop is assumed first.
    Gaps through the stop fill at the worse price.
    """
    sign = 1 if side == "long" else -1
    entry = bars[seen + 1][0]
    risk = (entry - stop) * sign
    if risk <= 0 or (target - entry) * sign <= 0:
        return {"filled": False, "entry": entry, "exit_bar": seen + 1}
    exit_price, reason, best, worst, i = None, None, 0.0, 0.0, seen + 1
    for i in range(seen + 1, len(bars)):
        o, h, l, c, _ = bars[i]
        good, bad = (h, l) if sign > 0 else (l, h)
        worst = min(worst, (bad - entry) * sign / risk)
        if (bad - stop) * sign <= 0:
            exit_price, reason = (o if (o - stop) * sign < 0 else stop), "stop"
            break
        best = max(best, (good - entry) * sign / risk)
        if (good - target) * sign >= 0:
            exit_price, reason = target, "target"
            break
    if exit_price is None:
        exit_price, reason = bars[-1][3], "close"
    gross = (exit_price - entry) * sign / risk
    cost = (entry + exit_price) * fee / risk
    return {"filled": True, "entry": entry, "exit": exit_price, "reason": reason, "exit_bar": i,
            "gross_r": gross, "cost_r": cost, "net_r": gross - cost, "best_r": best, "worst_r": worst}


def review(bars, seen, side, stop, target, reason):
    """Judge the decision using only what was visible when it was made."""
    price = bars[seen][3]
    sign = 1 if side == "long" else -1
    high, low = opening_range(bars)
    risk = (price - stop) * sign
    typical = statistics.mean(b[1] - b[2] for b in bars[max(0, seen - 11):seen + 1])
    edge = high if side == "long" else low
    beyond = (price - edge) * sign
    cost = 2 * price * FEE_PER_SIDE / risk
    return [
        ("reward", (target - price) * sign / risk >= MIN_REWARD,
         f"Target is {(target - price) * sign / risk:.1f} times the risk (aim for {MIN_REWARD} or more)"),
        ("stop_room", risk >= typical,
         f"Stop is {risk / typical:.1f} typical candles away (under 1.0 gets hit by normal noise)"),
        ("breakout", beyond > 0,
         "Price had closed outside the opening range in your direction" if beyond > 0
         else "Price had not closed outside the opening range in your direction"),
        ("not_chasing", beyond <= high - low,
         f"Price was {max(beyond, 0) / (high - low):.1f} opening ranges past the breakout (over 1.0 is chasing)"),
        ("costs", cost <= 0.25,
         f"Costs would take about {cost:.2f}R (over 0.25R is hard to overcome)"),
        ("reason", len(reason.split()) >= 4, "You wrote down a reason before entering"
         if len(reason.split()) >= 4 else "You didn't write a clear reason (at least a few words)"),
    ]


ADVICE = {
    "reward": "Taking trades where the target is too close for the risk",
    "stop_room": "Setting stops inside normal price noise",
    "breakout": "Entering before price has broken out",
    "not_chasing": "Chasing after the move has already gone",
    "costs": "Taking trades where costs eat too much of the reward",
    "reason": "Entering without writing a clear reason",
}


# ---------- journal and session ----------

def read_json(name, default):
    path = HOME / name
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def write_json(name, value):
    HOME.mkdir(parents=True, exist_ok=True)
    part = HOME / (name + ".part")
    part.write_text(json.dumps(value, indent=1), encoding="utf-8")
    part.replace(HOME / name)


def current(days):
    session = read_json("session.json", None)
    if not session:
        raise GymError("No drill is running. Start a new one.")
    if session["day"] not in days:
        raise GymError("The price data for this drill is gone. Start a new drill.")
    return session, scaled(days[session["day"]], session["scale"])


def scaled(bars, scale):
    """Rescale so the day opens at 1,000. Hides which day it is; percentages are unchanged."""
    return [tuple(round(p * scale, 2) for p in b[:4]) + (b[4],) for b in bars]


# ---------- display ----------

def clock(index):
    """Time at which a bar closes."""
    minutes = 570 + 5 * (index + 1)
    return f"{minutes // 60}:{minutes % 60:02d}"


def chart(bars, lines, height=16):
    """Text candles. `lines` maps a label to a price."""
    prices = [b[1] for b in bars] + [b[2] for b in bars] + list(lines.values())
    top, bottom = max(prices), min(prices)
    step = (top - bottom) / (height - 1) or 1
    row = lambda p: round((top - p) / step)
    grid = [[" "] * len(bars) for _ in range(height)]
    labels = {}
    for name, price in lines.items():
        labels.setdefault(row(price), []).append(name)
        grid[row(price)] = ["·"] * len(bars)
    for x, (o, h, l, c, _) in enumerate(bars):
        for y in range(row(h), row(l) + 1):
            grid[y][x] = "│"
        for y in range(row(max(o, c)), row(min(o, c)) + 1):
            grid[y][x] = "█" if c >= o else "░"
    return "\n".join(f"{top - y * step:8.2f} {''.join(line)} {', '.join(labels.get(y, []))}".rstrip()
                     for y, line in enumerate(grid))


def show(bars, seen, waits):
    high, low = opening_range(bars)
    price = bars[seen][3]
    typical = statistics.mean(b[1] - b[2] for b in bars[max(0, seen - 11):seen + 1])
    state = "above" if price > high else "below" if price < low else "inside"
    print(chart(bars[:seen + 1], {"range high": high, "range low": low}))
    print("(one column = 5 minutes, █ = up, ░ = down)\n")
    print(f"Time {clock(seen)} New York. Price {price:.2f}, {state} the opening range.")
    print(f"Opening range (9:30 to 9:45): {low:.2f} to {high:.2f}. Typical 5-minute candle: {typical:.2f}.")
    if waits < MAX_WAITS and seen + WAIT_BARS < LAST_ENTRY:
        print(f"Choose: long, short, wait (up to {MAX_WAITS - waits} more) or skip.")
    else:
        print("Choose: long, short or skip. This is the last decision of the day.")


# ---------- commands ----------

def cmd_setup(args):
    if not 1 <= args.months <= 60:
        raise GymError("Choose between 1 and 60 months.")
    saved, missing = download(args.months)
    days = load_days()
    if not days:
        raise GymError("No usable market days were found in the download.")
    print(f"Ready. {len(days)} past market days are on your computer in {HOME / 'data'}.")
    if missing:
        print("Not published yet: " + ", ".join(missing))
    print("Price data: Binance Vision, CC BY-NC-SA 4.0. Free for non-commercial learning.")


def cmd_new(args):
    days = need_days()
    running = read_json("session.json", None)
    if running and not args.force:
        raise GymError("A drill is already running. Finish it, or skip it first.")
    used = {t["day"] for t in read_json("journal.json", [])}
    fresh = [d for d in days if d not in used] or list(days)
    day = random.Random(args.seed).choice(fresh)
    scale = 1000 / days[day][0][0]
    bars = scaled(days[day], scale)
    seen = first_decision(bars)
    write_json("session.json", {"day": day, "scale": scale, "seen": seen, "waits": 0})
    print("NEW DRILL. A real past market day. The date and price level are hidden.\n")
    show(bars, seen, 0)


def cmd_show(args):
    session, bars = current(need_days())
    show(bars, session["seen"], session["waits"])


def finish(session, record):
    journal = read_json("journal.json", [])
    journal.append({"day": session["day"], "saved": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                    "waits": session["waits"], **record})
    write_json("journal.json", journal)
    (HOME / "session.json").unlink()


def cmd_wait(args):
    session, bars = current(need_days())
    if session["waits"] >= MAX_WAITS or session["seen"] + WAIT_BARS >= LAST_ENTRY:
        raise GymError("No more waiting today. Choose long, short or skip.")
    session["seen"] += WAIT_BARS
    session["waits"] += 1
    write_json("session.json", session)
    show(bars, session["seen"], session["waits"])


def cmd_skip(args):
    session, bars = current(need_days())
    seen = session["seen"]
    finish(session, {"action": "skip", "reason": args.reason})
    print(chart(bars, {"you stopped here": bars[seen][3]}))
    print(f"\nNo trade: 0R. This is the full day ({session['day']}). You skipped at {clock(seen)}.")
    print("Skipping is a real decision. Judge it by what you knew then, not by what happened next.")


def cmd_trade(args):
    session, bars = current(need_days())
    seen, side = session["seen"], args.side
    price, sign = bars[seen][3], 1 if side == "long" else -1
    if not all(map(math.isfinite, (args.stop, args.target))):
        raise GymError("Stop and target must be numbers.")
    if (price - args.stop) * sign <= 0:
        raise GymError(f"For a {side}, the stop must be {'below' if sign > 0 else 'above'} the price ({price:.2f}).")
    if (args.target - price) * sign <= 0:
        raise GymError(f"For a {side}, the target must be {'above' if sign > 0 else 'below'} the price ({price:.2f}).")
    checks = review(bars, seen, side, args.stop, args.target, args.reason)
    result = simulate(bars, seen, side, args.stop, args.target)
    if not result["filled"]:
        raise GymError("Price jumped past your stop or target before the order filled. Choose again.")
    finish(session, {"action": side, "stop": args.stop, "target": args.target, "reason": args.reason,
                     "failed": [k for k, ok, _ in checks if not ok],
                     **{k: round(v, 4) if isinstance(v, float) else v for k, v in result.items()
                        if k not in ("filled", "reason")}, "exit_reason": result["reason"]})
    print(chart(bars[:result["exit_bar"] + 1],
                {"entry": result["entry"], "stop": args.stop, "target": args.target}))
    how = {"stop": "Stopped out", "target": "Target hit", "close": "Closed at the end of the day"}[result["reason"]]
    print(f"\nRESULT: {how} at {clock(result['exit_bar'])}. Entry {result['entry']:.2f}, exit {result['exit']:.2f}.")
    print(f"Before costs {result['gross_r']:+.2f}R, costs {result['cost_r']:.2f}R, "
          f"after costs {result['net_r']:+.2f}R ({'-' if result['net_r'] < 0 else '+'}${abs(result['net_r'] * RISK):.0f} when risking ${RISK:.0f}).")
    print(f"Best point {result['best_r']:+.2f}R, worst point {result['worst_r']:+.2f}R. The day was {session['day']}.")
    print(f"\nDECISION: {sum(ok for _, ok, _ in checks)} of {len(checks)} checks passed (judged on what you could see).")
    for _, ok, text in checks:
        print(f"  {'✓' if ok else '✗'} {text}")


def interval(values):
    """Mean and a rough 95% range for it."""
    mean = statistics.mean(values)
    half = 1.96 * statistics.stdev(values) / math.sqrt(len(values)) if len(values) > 1 else float("inf")
    return mean, mean - half, mean + half


def cmd_progress(args):
    journal = read_json("journal.json", [])
    trades = [t for t in journal if t["action"] != "skip"]
    print(f"{len(journal)} drills: {len(trades)} trades, {len(journal) - len(trades)} skipped.")
    if not trades:
        print("No trades to measure yet.")
        return
    net = [t["net_r"] for t in trades]
    print(f"Winning trades: {sum(r > 0 for r in net)} of {len(net)}. Total after costs: {sum(net):+.2f}R. "
          f"Costs paid: {sum(t['cost_r'] for t in trades):.2f}R.")
    mean, low, high = interval(net)
    if len(net) < ENOUGH_TRADES:
        print(f"Average {mean:+.2f}R per trade. Too few trades to tell skill from luck "
              f"({len(net)} of at least {ENOUGH_TRADES}).")
    else:
        verdict = ("better than luck in practice" if low > 0 else "losing" if high < 0 else "not clearly different from zero")
        print(f"Average {mean:+.2f}R per trade, likely between {low:+.2f}R and {high:+.2f}R: {verdict}.")
    mistakes = Counter(k for t in trades for k in t["failed"])
    if mistakes:
        print("\nMost repeated mistakes:")
        for key, count in mistakes.most_common(3):
            print(f"  {count} of {len(trades)} trades: {ADVICE[key]}")
    else:
        print("\nEvery trade passed every decision check.")
    recent = trades[-10:]
    clean = sum(not t["failed"] for t in recent)
    print(f"Clean decisions in your last {len(recent)} trades: {clean}.")


def breakout_results(days, fee, flip=None):
    """The lesson 2 rule on every day: enter on the first breakout by noon, stop at the
    other side of the range, target 2 times the risk. `flip` picks random directions."""
    results = []
    for bars in days.values():
        high, low = opening_range(bars)
        seen = first_decision(bars)
        close = bars[seen][3]
        if low <= close <= high:
            continue
        side = "long" if close > high else "short"
        entry = bars[seen + 1][0]
        distance = abs(entry - (low if side == "long" else high))
        if flip:
            side = flip.choice(["long", "short"])
        sign = 1 if side == "long" else -1
        out = simulate(bars, seen, side, entry - sign * distance, entry + 2 * sign * distance, fee)
        if out["filled"]:
            results.append(out["net_r"])
    return results


def cmd_evidence(args):
    days = need_days()
    span = f"{min(days)} to {max(days)}"
    print(f"Lesson 2 breakout rule on every downloaded day ({len(days)} days, {span}):\n")
    rows = [("Rule, no costs", breakout_results(days, 0)),
            ("Rule, after costs", breakout_results(days, FEE_PER_SIDE))]
    for name, values in rows:
        mean, low, high = interval(values)
        print(f"  {name:18} {len(values)} trades, {sum(v > 0 for v in values) / len(values):.0%} winners, "
              f"average {mean:+.3f}R (likely {low:+.3f}R to {high:+.3f}R)")
    rng = random.Random(7)
    coin = [statistics.mean(breakout_results(days, FEE_PER_SIDE, rng)) for _ in range(200)]
    print(f"  {'Coin flip, costs':18} average {statistics.mean(coin):+.3f}R over 200 runs")
    beat = sum(statistics.mean(rows[1][1]) > c for c in coin) / len(coin)
    print(f"\nThe rule beat {beat:.0%} of the coin-flip runs. Bitcoin in US market hours only; "
          "costs are 0.05% each way.")


def main(argv=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(prog="gym")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("setup"); p.add_argument("--months", type=int, default=12); p.set_defaults(run=cmd_setup)
    p = sub.add_parser("new"); p.add_argument("--seed", type=int); p.add_argument("--force", action="store_true")
    p.set_defaults(run=cmd_new)
    sub.add_parser("show").set_defaults(run=cmd_show)
    sub.add_parser("wait").set_defaults(run=cmd_wait)
    p = sub.add_parser("skip"); p.add_argument("--reason", default=""); p.set_defaults(run=cmd_skip)
    p = sub.add_parser("trade"); p.add_argument("side", choices=["long", "short"])
    p.add_argument("--stop", type=float, required=True); p.add_argument("--target", type=float, required=True)
    p.add_argument("--reason", default=""); p.set_defaults(run=cmd_trade)
    sub.add_parser("progress").set_defaults(run=cmd_progress)
    sub.add_parser("evidence").set_defaults(run=cmd_evidence)
    args = parser.parse_args(argv)
    try:
        args.run(args)
    except GymError as err:
        print(f"Can't do that: {err}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
