import io
import os
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).parents[1] / "plugins/trading-gym/engine"))
import gym


def flat(count=gym.BARS_PER_DAY, price=100.0):
    return [(price, price + 1, price - 1, price, 1.0)] * count


class Fills(unittest.TestCase):
    def test_target_long_and_short(self):
        bars = flat()
        bars[12] = (100, 111, 99.5, 110, 1)
        out = gym.simulate(bars, 10, "long", 95, 110, fee=0)
        self.assertEqual((out["reason"], out["net_r"], out["exit_bar"]), ("target", 2.0, 12))
        bars[12] = (100, 100.5, 89, 90, 1)
        out = gym.simulate(bars, 10, "short", 105, 90, fee=0)
        self.assertEqual((out["reason"], out["net_r"]), ("target", 2.0))

    def test_stop_wins_when_one_bar_touches_both(self):
        bars = flat()
        bars[12] = (100, 120, 80, 100, 1)
        for side, stop, target in (("long", 95, 110), ("short", 105, 90)):
            out = gym.simulate(bars, 10, side, stop, target, fee=0)
            self.assertEqual((out["reason"], out["net_r"]), ("stop", -1.0))

    def test_gap_through_stop_fills_worse(self):
        bars = flat()
        bars[12] = (90, 91, 89, 90, 1)
        self.assertEqual(gym.simulate(bars, 10, "long", 95, 110, fee=0)["net_r"], -2.0)

    def test_closes_at_end_of_day_and_charges_both_sides(self):
        out = gym.simulate(flat(), 10, "long", 95, 110, fee=0.001)
        self.assertEqual(out["reason"], "close")
        self.assertAlmostEqual(out["cost_r"], 200 * 0.001 / 5)
        self.assertAlmostEqual(out["net_r"], -out["cost_r"])

    def test_unfilled_when_open_is_past_stop(self):
        bars = flat()
        bars[11] = (94, 95, 93, 94, 1)
        self.assertFalse(gym.simulate(bars, 10, "long", 95, 110)["filled"])


class NoPeeking(unittest.TestCase):
    def test_decision_point_and_review_ignore_the_future(self):
        bars = flat()
        bars[9] = (100, 104, 100, 103, 1)
        seen = gym.first_decision(bars)
        self.assertEqual(seen, 9)
        changed = bars[:10] + [(5, 500, 1, 50, 1)] * (len(bars) - 10)
        self.assertEqual(gym.first_decision(changed), seen)
        args = (seen, "long", 99, 111, "broke out of the range")
        self.assertEqual(gym.review(bars, *args), gym.review(changed, *args))

    def test_quiet_day_asks_at_noon(self):
        self.assertEqual(gym.clock(gym.first_decision(flat())), "12:00")


class Review(unittest.TestCase):
    def failed(self, *args):
        bars = flat()
        bars[9] = (100, 104, 100, 103, 1)
        return {k for k, ok, _ in gym.review(bars, 9, *args) if not ok}

    def test_clean_trade_passes(self):
        self.assertEqual(self.failed("long", 99, 111, "closed above the range"), set())

    def test_mistakes_are_named(self):
        self.assertEqual(self.failed("long", 102.8, 103.1, ""), {"reward", "stop_room", "costs", "reason"})
        self.assertIn("breakout", self.failed("short", 107, 95, "it looks too high now"))


class Commands(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.old, gym.HOME = gym.HOME, Path(self.tmp.name)
        self.addCleanup(setattr, gym, "HOME", self.old)

    def write_days(self, starts, unit=1_000_000):
        (gym.HOME / "data").mkdir(exist_ok=True)
        rows = []
        for start in starts:
            for i in range(gym.BARS_PER_DAY):
                stamp = int((start + timedelta(minutes=5 * i)).timestamp()) * unit
                rows.append(f"{stamp},50000,50100,49900,50000,1,0")
        (gym.HOME / "data" / "x.csv").write_text("\n".join(rows))

    def run_gym(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            code = gym.main(list(args))
        return code, out.getvalue() + err.getvalue()

    def test_sessions_follow_new_york_clock_changes_and_skip_weekends(self):
        ny = ZoneInfo("America/New_York")
        starts = [datetime(2026, 1, 5, 9, 30, tzinfo=ny), datetime(2026, 7, 6, 9, 30, tzinfo=ny),
                  datetime(2026, 7, 4, 9, 30, tzinfo=ny)]
        for unit in (1000, 1_000_000):
            self.write_days(starts, unit)
            self.assertEqual(list(gym.load_days()), ["2026-01-05", "2026-07-06"])

    def test_full_drill(self):
        self.assertEqual(self.run_gym("new")[0], 2)
        self.write_days([datetime(2026, 7, 6, 9, 30, tzinfo=ZoneInfo("America/New_York"))])
        code, text = self.run_gym("new")
        self.assertEqual(code, 0)
        self.assertNotIn("2026", text)
        self.assertNotIn("50000", text)
        self.assertEqual(self.run_gym("new")[0], 2)
        self.assertIn("must be below", self.run_gym("trade", "long", "--stop", "1010", "--target", "1020")[1])
        self.assertEqual(self.run_gym("trade", "long", "--stop", "nan", "--target", "1020")[0], 2)
        for _ in range(gym.MAX_WAITS):
            self.assertEqual(self.run_gym("wait")[0], 0)
        self.assertEqual(self.run_gym("wait")[0], 2)
        code, text = self.run_gym("trade", "long", "--stop", "990", "--target", "1020", "--reason", "testing a full drill")
        self.assertEqual(code, 0)
        self.assertIn("RESULT: Closed at the end of the day", text)
        self.assertIn("Too few trades", self.run_gym("progress")[1])
        self.assertEqual(self.run_gym("show")[0], 2)

    def test_skip_is_recorded_without_a_result(self):
        self.write_days([datetime(2026, 7, 6, 9, 30, tzinfo=ZoneInfo("America/New_York"))])
        self.run_gym("new")
        self.assertIn("0R", self.run_gym("skip")[1])
        self.assertIn("0 trades, 1 skipped", self.run_gym("progress")[1])

    def test_months_cross_the_year(self):
        self.assertEqual(gym.last_months(2, date(2026, 1, 31)), ["2025-12", "2025-11"])


if __name__ == "__main__":
    unittest.main()
