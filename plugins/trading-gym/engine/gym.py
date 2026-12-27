#!/usr/bin/env python3
"""Trading Gym engine: replays past market days, fills trades and keeps score.

Claude teaches. This file decides every price, fill and score, so results can't
be made up. Python 3.9+ standard library only.
"""
import argparse
import csv
import http.client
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
FEE_PER_SIDE = 0.0005    # practice assumption: 0.05% of trade value, each way (a futures-style rate)
HIGHER_FEE = 0.001       # shown next to it in the lesson 2 test: a common spot rate
RISK = 100.0             # every practice trade risks $100 before costs
MIN_REWARD = 1.5
MAX_REWARD = 5.0         # further than this is rarely reached in one day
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
            except (OSError, http.client.HTTPException, zipfile.BadZipFile, IndexError) as err:
                raise GymError(f"The price download was interrupted ({err or type(err).__name__}). "
                               "Check your connection and run setup again. Finished months are kept.")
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
        with open(path, newline="", encoding="utf-8", errors="replace") as handle:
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


def typical_candle(bars, seen):
    """Average height of the last hour of visible candles."""
    return statistics.mean(b[1] - b[2] for b in bars[max(0, seen - 11):seen + 1]) or 0.01


def first_decision(bars):
    """Index of the last visible bar. Uses only bars up to that point."""
    high, low = opening_range(bars)
    for i in range(OPENING_BARS, LAST_FIRST_DECISION):
        if bars[i][3] > high or bars[i][3] < low:
            return i
    return LAST_FIRST_DECISION - 1


def starting_bar(bars, rng):
    """Where a drill begins. Mostly at the first breakout, sometimes right after the
    opening range (nothing to do yet) or later on, so "trade now" isn't always the answer."""
    start = first_decision(bars)
    kind = rng.random()
    if kind < 0.2:
        return OPENING_BARS - 1
    if kind < 0.4:
        return start + rng.choice([6, 12, 18])
    return start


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
        if (bad - stop) * sign <= 0:
            exit_price, reason = (o if (o - stop) * sign < 0 else stop), "stop"
            worst = min(worst, (exit_price - entry) * sign / risk)
            break
        worst = min(worst, (bad - entry) * sign / risk)
        if (good - target) * sign >= 0:
            exit_price, reason = target, "target"
            best = max(best, (target - entry) * sign / risk)
            break
        best = max(best, (good - entry) * sign / risk)
    if exit_price is None:
        exit_price, reason = bars[-1][3], "close"
    gross = (exit_price - entry) * sign / risk
    cost = (entry + exit_price) * fee / risk
    return {"filled": True, "entry": entry, "exit": exit_price, "reason": reason, "exit_bar": i,
            "gross_r": gross, "cost_r": cost, "net_r": gross - cost, "best_r": best, "worst_r": worst}


def review(bars, seen, side, stop, target):
    """Judge the plan using only what was visible when it was made.

    Returns (name, passed, text). These are plan checks, not a forecast: passing them all
    doesn't predict a winning trade. The written reason is left for the coach to judge.
    """
    price = bars[seen][3]
    sign = 1 if side == "long" else -1
    high, low = opening_range(bars)
    risk = (price - stop) * sign
    # Rounded as shown, so a number that looks like it passes does pass.
    reward = round((target - price) * sign / risk, 1)
    room = round(risk / typical_candle(bars, seen), 1)
    edge = high if side == "long" else low
    broke_out = any((b[3] - edge) * sign > 0 for b in bars[OPENING_BARS:seen + 1])
    past = round(max((price - edge) * sign, 0) / ((high - low) or 0.01), 1)
    cost = round(2 * price * FEE_PER_SIDE / risk, 2)
    where = "above" if sign > 0 else "below"
    checks = [
        ("breakout", broke_out,
         f"A candle had closed {where} the opening range" if broke_out else
         f"No candle had closed {where} the opening range yet, so this wasn't the lesson 2 setup"),
        ("stop_room", room >= 1,
         f"Stop was {room:.1f} typical candles away (aim for 1 or more)"),
        ("reward", MIN_REWARD <= reward <= MAX_REWARD,
         f"Target was {reward:.1f} times the risk (aim for {MIN_REWARD:g} to {MAX_REWARD:g})"),
        ("costs", cost <= 0.25,
         f"Costs would take about {cost:.2f}R (aim for 0.25R or less)"),
    ]
    if broke_out:
        checks.insert(1, ("not_chasing", past <= 1,
                          f"Price was {past:.1f} range heights past the breakout (over 1 is chasing)"))
    return checks


ADVICE = {
    "reward": "Target too close or too far away for the risk",
    "stop_room": "Stop so close that a normal candle can hit it",
    "breakout": "Entering without a breakout, which is the lesson 2 setup",
    "not_chasing": "Chasing after the move has already gone",
    "costs": "Stop so close that costs eat too much",
}


# ---------- journal and session ----------

def read_json(name, default):
    """Read a saved file. A damaged one is set aside instead of locking the learner out."""
    path = HOME / name
    if not path.exists():
        return default
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(value, type(default)):
            return value
    except ValueError:  # includes bad JSON and bad text encoding
        pass
    path.replace(HOME / (name + ".bad"))
    print(f"Note: {name} was damaged, so it was set aside as {name}.bad.\n")
    return default


def read_journal():
    return [t for t in read_json("journal.json", []) if isinstance(t, dict) and "day" in t and "action" in t]


def read_session(days):
    """The running drill, or None if there isn't a usable one."""
    session = read_json("session.json", {})
    whole = {"day", "scale", "seen", "waits"} <= session.keys()
    return session if whole and session["day"] in days else None


def write_json(name, value):
    HOME.mkdir(parents=True, exist_ok=True)
    part = HOME / (name + ".part")
    part.write_text(json.dumps(value, indent=1), encoding="utf-8")
    part.replace(HOME / name)


def current(days):
    session = read_session(days)
    if not session:
        raise GymError("No drill is running. Start a new one.")
    return session, scaled(days[session["day"]], session["scale"])


def scaled(bars, scale):
    """Rescale so the day opens at 1,000. Hides which day it is; percentages are unchanged."""
    return [tuple(round(p * scale, 2) for p in b[:4]) + (b[4],) for b in bars]


# ---------- display ----------

def clock(index):
    """Time at which a bar closes."""
    minutes = 570 + 5 * (index + 1)
    return f"{minutes // 60}:{minutes % 60:02d}"


def grouped(bars, size):
    """Join neighbouring candles, for example three 5-minute candles into one of 15 minutes."""
    chunks = [bars[i:i + size] for i in range(0, len(bars), size)]
    return [(c[0][0], max(b[1] for b in c), min(b[2] for b in c), c[-1][3]) for c in chunks]


def chart(bars, lines, height=16):
    """Text candles. `lines` maps a label to a price. Fits an 80-column window."""
    size = 1 if len(bars) <= 28 else 3
    candles = grouped(bars, size)
    prices = [p for b in candles for p in b[1:3]] + list(lines.values())
    top, bottom = max(prices), min(prices)
    step = (top - bottom) / (height - 1) or 1
    row = lambda p: round((top - p) / step)
    width = 2 * len(candles)
    grid = [[" "] * width for _ in range(height)]
    labels = {}
    for name, price in lines.items():
        labels.setdefault(row(price), []).append(name)
        grid[row(price)] = ["·"] * width
    for i, (o, h, l, c) in enumerate(candles):
        for y in range(row(h), row(l) + 1):
            grid[y][2 * i] = "│"
        for y in range(row(max(o, c)), row(min(o, c)) + 1):
            grid[y][2 * i] = "█" if c >= o else "░"
    times = [" "] * (width + 5)
    every = 6 if size == 1 else 4  # a label every 30 minutes, or every hour
    for i in range(0, len(candles), every):
        times[2 * i:2 * i + 5] = f"{clock(i * size - 1):5}"
    rows = [f"{top - y * step:8.2f} {''.join(line)} {', '.join(labels.get(y, []))}".rstrip()
            for y, line in enumerate(grid)]
    key = f"Each candle is {5 * size} minutes. █ price rose, ░ price fell, │ high and low."
    return "\n".join(rows + [" " * 9 + "".join(times).rstrip(), key])


def describe(bars, seen):
    high, low = opening_range(bars)
    price = bars[seen][3]
    if price > high or price < low:
        side, past = ("above", price - high) if price > high else ("below", low - price)
        return f"{past:.2f} points {side} the opening range ({past / ((high - low) or 0.01):.1f} range heights past it)"
    closes = [b[3] for b in bars[OPENING_BARS:seen + 1]]
    if any(c > high or c < low for c in closes):
        return "back inside the opening range after an earlier breakout"
    return "inside the opening range, with no breakout yet"


def show(bars, seen, waits):
    high, low = opening_range(bars)
    price = bars[seen][3]
    print(chart(bars[:seen + 1], {"range high": high, "range low": low}))
    print(f"\nTime {clock(seen)} New York. Price {price:.2f}, {describe(bars, seen)}.")
    print(f"Opening range (9:30 to 9:45): {low:.2f} to {high:.2f}.")
    print(f"Typical 5-minute candle: {typical_candle(bars, seen):.2f} points. "
          f"Costs: about {2 * price * FEE_PER_SIDE:.0f} point per trade.\n")
    print("Plan checks: a candle closed outside the range, price hasn't run too far, stop at least "
          f"1 typical candle\nand 4 points away, target {MIN_REWARD:g} to {MAX_REWARD:g} times the risk.\n")
    if can_wait(seen, waits):
        left = MAX_WAITS - waits
        print(f"Choose: long (bet it rises), short (bet it falls), wait 30 minutes (up to {left} more) or skip the day.")
    else:
        print("Choose: long (bet it rises), short (bet it falls) or skip the day. This is the last decision.")


def can_wait(seen, waits):
    return waits < MAX_WAITS and seen + WAIT_BARS < LAST_ENTRY


def money(r):
    dollars = round(r * RISK)
    return f"{'-' if dollars < 0 else '+'}${abs(dollars)}"


def count_of(number, word):
    return f"{number} {word}{'' if number == 1 else 's'}"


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
    if read_session(days):
        raise GymError("A drill is already running. Finish it, or skip it first.")
    used = {t["day"] for t in read_journal()}
    fresh = [d for d in days if d not in used]
    rng = random.Random(args.seed)
    day = rng.choice(fresh or list(days))
    scale = 1000 / days[day][0][0]
    bars = scaled(days[day], scale)
    seen = starting_bar(bars, rng)
    write_json("session.json", {"day": day, "scale": scale, "seen": seen, "waits": 0, "repeat": not fresh})
    print("NEW DRILL. A real past market day. The date and real price are hidden, and the day starts at 1,000.")
    if not fresh:
        print("You've used every downloaded day, so this one is a repeat and won't count in your averages.")
    print()
    show(bars, seen, 0)


def cmd_show(args):
    session, bars = current(need_days())
    show(bars, session["seen"], session["waits"])


def finish(session, record):
    journal = read_journal()
    journal.append({"day": session["day"], "repeat": session.get("repeat", False), "saved": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                    "waits": session["waits"], **record})
    write_json("journal.json", journal)
    (HOME / "session.json").unlink()
    return journal


def clean_streaks(journal):
    """(current, best) run of trades that passed every plan check."""
    now = best = 0
    for trade in journal:
        if is_trade(trade):
            now = 0 if trade["failed"] else now + 1
            best = max(best, now)
    return now, best


def is_trade(record):
    return record["action"] in ("long", "short") and {"net_r", "cost_r", "failed"} <= record.keys()


def cmd_wait(args):
    session, bars = current(need_days())
    if not can_wait(session["seen"], session["waits"]):
        raise GymError("No more waiting today. Choose long, short or skip.")
    session["seen"] += WAIT_BARS
    session["waits"] += 1
    write_json("session.json", session)
    show(bars, session["seen"], session["waits"])


def cmd_skip(args):
    session, bars = current(need_days())
    seen = session["seen"]
    finish(session, {"action": "skip", "reason": args.reason})
    print(chart(bars, {"you skipped": bars[seen][3]}))
    print(f"\nRESULT: No trade, 0R. You skipped at {clock(seen)}. The chart shows the full day, {session['day']}.")
    print(f"\nDECISION: When you skipped, price was {describe(bars, seen)}.")
    print("Judge the skip by that, not by what happened next.")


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
    risk = (price - args.stop) * sign
    if risk < 2 * price * FEE_PER_SIDE:
        raise GymError("That stop is so close that costs alone would be more than your whole risk. Choose one further away.")
    if (args.target - price) * sign > 10 * risk:
        raise GymError("That target is more than 10 times your risk, which is very unlikely in one day. Choose a nearer one.")
    words = len(set(args.reason.lower().split()))
    # Some languages, such as Chinese and Thai, don't put spaces between words.
    if words < 3 and (args.reason.isascii() or len(args.reason.strip()) < 6):
        raise GymError("Write a short reason first: what on the chart makes you want this trade?")
    checks = review(bars, seen, side, args.stop, args.target)
    result = simulate(bars, seen, side, args.stop, args.target)
    if not result["filled"]:
        finish(session, {"action": "not filled", "reason": args.reason})
        print("RESULT: No trade, 0R. Price jumped past your stop or target before the order could fill. This drill is over.")
        return
    journal = finish(session, {"action": side, "stop": args.stop, "target": args.target, "reason": args.reason,
                               "failed": [k for k, ok, _ in checks if not ok],
                               **{k: round(v, 4) if isinstance(v, float) else v for k, v in result.items()
                                  if k not in ("filled", "reason")}, "exit_reason": result["reason"]})
    passed, net = sum(ok for _, ok, _ in checks), result["net_r"]
    print(chart(bars[:result["exit_bar"] + 1],
                {"entry": result["entry"], "stop": args.stop, "target": args.target}))
    how = {"stop": "Stopped out", "target": "Target hit", "close": "Closed at the end of the day"}[result["reason"]]
    print(f"\nRESULT: {how} at {clock(result['exit_bar'])}. Entry {result['entry']:.2f}, exit {result['exit']:.2f}.")
    costs = round(result["gross_r"] * RISK) - round(net * RISK)  # so the rounded sum adds up
    print(f"  Trade {money(result['gross_r'])}, costs -${costs}, "
          f"total {money(net)} ({net:+.2f}R, where 1R is the ${RISK:.0f} you planned to risk).")
    print(f"  Best point {result['best_r']:+.2f}R, worst point {result['worst_r']:+.2f}R before costs. The day was {session['day']}.")
    size = RISK * result["entry"] / abs(result["entry"] - args.stop)
    print(f"  To risk ${RISK:.0f} with this stop, you'd hold a position worth about ${size:,.0f}.")
    print(f"\nDECISION: {passed} of {len(checks)} plan checks passed, judged on what you could see.")
    for _, ok, text in checks:
        print(f"  {'✓' if ok else '✗'} {text}")
    print("  These check your planning. Passing them doesn't predict a winning trade.")
    now, best = clean_streaks(journal)
    print(f"\nClean plans in a row: {now}. Best: {best}.")
    print(f"Share it: Day Trading Gym, drill {len(journal)} | plan {passed}/{len(checks)} | result {net:+.2f}R | clean streak {now}")


def interval(values):
    """Mean and a rough 95% range for it."""
    mean = statistics.mean(values)
    half = 1.96 * statistics.stdev(values) / math.sqrt(len(values)) if len(values) > 1 else float("inf")
    return mean, mean - half, mean + half


def cmd_progress(args):
    journal = read_journal()
    trades = [t for t in journal if is_trade(t)]
    print(f"{count_of(len(journal), 'drill')}: {count_of(len(trades), 'trade')}, {len(journal) - len(trades)} without a trade.")
    if not trades:
        print("No trades to measure yet.")
        return
    mistakes = Counter(k for t in trades for k in t["failed"])
    if mistakes:
        print("\nPlan checks missed, most often first:")
        for key, count in mistakes.most_common():
            print(f"  {count} of {count_of(len(trades), 'trade')}: {ADVICE.get(key, key)}")
    else:
        print("\nEvery trade passed every plan check.")
    recent = trades[-10:]
    now, best = clean_streaks(trades)
    print(f"Clean plans: {sum(not t['failed'] for t in recent)} of your last {count_of(len(recent), 'trade')}. "
          f"In a row: {now}. Best: {best}.")

    first_time = [t for t in trades if not t.get("repeat")]
    if not first_time:
        return
    net = [t["net_r"] for t in first_time]
    print(f"\nResults after costs: {sum(net):+.2f}R in total, {sum(r > 0 for r in net)} of "
          f"{count_of(len(net), 'trade')} won, costs {sum(t['cost_r'] for t in first_time):.2f}R.")
    mean, low, high = interval(net)
    if len(net) < ENOUGH_TRADES:
        print(f"Average {mean:+.2f}R per trade. That's too few trades to mean anything yet, good or bad.")
    else:
        verdict = "above zero so far" if low > 0 else "a loss so far" if high < 0 else "not clearly different from zero"
        print(f"Average {mean:+.2f}R per trade, likely between {low:+.2f}R and {high:+.2f}R: {verdict}.")
        print("Even this can be luck. Telling a small edge from luck can take 1,000 trades or more.")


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
    rows = [("No costs", breakout_results(days, 0)),
            (f"Costs {FEE_PER_SIDE:.2%} each way", breakout_results(days, FEE_PER_SIDE)),
            (f"Costs {HIGHER_FEE:.2%} each way", breakout_results(days, HIGHER_FEE))]
    if len(rows[0][1]) < 2:
        raise GymError("There aren't enough breakouts in the downloaded days to test the rule. Run setup again.")
    for name, values in rows:
        mean, low, high = interval(values)
        print(f"  {name:20} {len(values)} trades, {sum(v > 0 for v in values) / len(values):.0%} winners, "
              f"average {mean:+.3f}R (likely {low:+.3f}R to {high:+.3f}R)")
    rng = random.Random(7)
    coin = [statistics.mean(breakout_results(days, FEE_PER_SIDE, rng)) for _ in range(200)]
    print(f"  {'Coin flip instead':20} average {statistics.mean(coin):+.3f}R over 200 runs, costs {FEE_PER_SIDE:.2%} each way")
    mean, low, high = interval(rows[1][1])
    beat = sum(mean > c for c in coin) / len(coin)
    print(f"\nAt {FEE_PER_SIDE:.2%} each way, the rule beat {beat:.0%} of the coin-flip runs.")
    print("After costs it " + ("made money on average here." if low > 0 else "lost money on average here." if high < 0
          else f"averaged a small {'gain' if mean > 0 else 'loss'}, too close to zero to call.")
          + " Beating a coin flip isn't the same as making a profit.")
    print("This is Bitcoin on weekdays, 9:30 to 16:00 New York. It says nothing certain about stocks.")


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(prog="gym")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("setup"); p.add_argument("--months", type=int, default=12); p.set_defaults(run=cmd_setup)
    p = sub.add_parser("new"); p.add_argument("--seed", type=int); p.set_defaults(run=cmd_new)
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
