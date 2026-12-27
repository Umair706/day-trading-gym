import http.client
import io
import json
import random
import sys
import tempfile
import unittest
import urllib.error
import zipfile
from contextlib import redirect_stderr, redirect_stdout
from datetime import date, datetime, timedelta
from pathlib import Path
from unittest import mock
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

    def test_best_and_worst_stop_at_the_exit(self):
        bars = flat()
        bars[12] = (100, 100.5, 80, 85, 1)
        self.assertEqual(gym.simulate(bars, 10, "long", 95, 110)["worst_r"], -1.0)
        bars[12] = (100, 130, 99.5, 120, 1)
        self.assertEqual(gym.simulate(bars, 10, "long", 95, 110)["best_r"], 2.0)


class NoPeeking(unittest.TestCase):
    def test_decision_point_and_review_ignore_the_future(self):
        bars = flat()
        bars[9] = (100, 104, 100, 103, 1)
        seen = gym.first_decision(bars)
        self.assertEqual(seen, 9)
        changed = bars[:10] + [(5, 500, 1, 50, 1)] * (len(bars) - 10)
        self.assertEqual(gym.first_decision(changed), seen)
        args = (seen, "long", 99, 111)
        self.assertEqual(gym.review(bars, *args), gym.review(changed, *args))
        for seed in range(30):
            self.assertEqual(gym.starting_bar(bars, random.Random(seed)), gym.starting_bar(changed, random.Random(seed)))

    def test_quiet_day_asks_at_noon(self):
        self.assertEqual(gym.clock(gym.first_decision(flat())), "12:00")


class Review(unittest.TestCase):
    def failed(self, *args, bars=None, seen=9):
        if bars is None:
            bars = flat()
            bars[9] = (100, 104, 100, 103, 1)
        return {k for k, ok, _ in gym.review(bars, seen, *args) if not ok}

    def test_clean_trade_passes(self):
        self.assertEqual(self.failed("long", 99, 111), set())

    def test_mistakes_are_named(self):
        self.assertEqual(self.failed("long", 102.8, 103.1), {"reward", "stop_room", "costs"})
        self.assertIn("breakout", self.failed("short", 107, 95))
        self.assertIn("reward", self.failed("long", 99, 130))

    def test_pullback_after_a_breakout_still_counts_as_a_breakout(self):
        bars = flat()
        bars[9] = (100, 104, 100, 103, 1)
        self.assertEqual(self.failed("long", 97, 105, bars=bars, seen=10), set())

    def test_numbers_that_look_like_a_pass_do_pass(self):
        bars = [(1000, 1002, 999, 1001, 1)] * 9 + [(1001, 1005, 1001, 1004, 1)]
        self.assertEqual(self.failed("long", 1000, 1010, bars=bars), set())

    def test_chasing(self):
        bars = flat()
        bars[9] = (100, 106, 100, 105, 1)
        self.assertEqual(self.failed("long", 98, 119, bars=bars), {"not_chasing"})
        names = [k for k, _, _ in gym.review(flat(), 9, "long", 98, 104)]
        self.assertNotIn("not_chasing", names)  # nothing to chase without a breakout


class Rule(unittest.TestCase):
    def test_coin_flip_really_flips(self):
        up = flat()
        up[9] = (100, 104, 100, 103, 1)
        up[10:] = [(103, 104, 102.5, 103, 1)] * (len(up) - 10)
        up[20] = (103, 130, 102.5, 125, 1)
        days = {str(i): up for i in range(200)}
        self.assertTrue(all(v == 2 for v in gym.breakout_results(days, 0)))
        flipped = gym.breakout_results(days, 0, random.Random(1))
        self.assertTrue(60 < sum(v > 0 for v in flipped) < 140)


class Commands(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.old, gym.HOME = gym.HOME, Path(self.tmp.name)
        self.addCleanup(setattr, gym, "HOME", self.old)

    def one_day(self, **kwargs):
        self.write_days([datetime(2026, 7, 6, 9, 30, tzinfo=ZoneInfo("America/New_York"))], **kwargs)

    def write_days(self, starts, unit=1_000_000, bars=gym.BARS_PER_DAY, later="50000,50100,49900,50000", after=99):
        (gym.HOME / "data").mkdir(exist_ok=True)
        rows = []
        for start in starts:
            for i in range(bars):
                stamp = int((start + timedelta(minutes=5 * i)).timestamp()) * unit
                prices = later if i > after else "50000,50100,49900,50000"
                rows.append(f"{stamp},{prices},1,0")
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
        self.one_day()
        code, text = self.run_gym("new", "--seed", "3")
        self.assertEqual(code, 0)
        self.assertNotIn("2026", text)
        self.assertNotIn("50000", text)
        self.assertEqual(self.run_gym("new")[0], 2)
        reason = ("--reason", "testing a full drill")
        self.assertIn("must be below", self.run_gym("trade", "long", "--stop", "1010", "--target", "1020", *reason)[1])
        self.assertEqual(self.run_gym("trade", "long", "--stop", "nan", "--target", "1020", *reason)[0], 2)
        self.assertIn("costs alone", self.run_gym("trade", "long", "--stop", "999.5", "--target", "1002", *reason)[1])
        self.assertIn("10 times", self.run_gym("trade", "long", "--stop", "990", "--target", "2000", *reason)[1])
        self.assertIn("reason", self.run_gym("trade", "long", "--stop", "990", "--target", "1020", "--reason", "a a a a")[1])
        for text, enough in (("价格收盘突破了区间高点", True), ("好", False)):
            with mock.patch.object(gym, "review", side_effect=StopIteration):
                if enough:
                    self.assertRaises(StopIteration, self.run_gym, "trade", "long", "--stop", "990", "--target", "1020", "--reason", text)
                else:
                    self.assertEqual(self.run_gym("trade", "long", "--stop", "990", "--target", "1020", "--reason", text)[0], 2)
        for _ in range(gym.MAX_WAITS):
            before = json.loads((gym.HOME / "session.json").read_text())["seen"]
            self.assertEqual(self.run_gym("wait")[0], 0)
            self.assertEqual(json.loads((gym.HOME / "session.json").read_text())["seen"], before + 6)
        self.assertEqual(self.run_gym("wait")[0], 2)
        code, text = self.run_gym("trade", "long", "--stop", "990", "--target", "1020", *reason)
        self.assertEqual(code, 0)
        self.assertIn("RESULT: Closed at the end of the day", text)
        self.assertIn("too few trades", self.run_gym("progress")[1])
        self.assertIn("1 of 1 trade:", self.run_gym("progress")[1])
        self.assertEqual(self.run_gym("show")[0], 2)
        self.assertIn("repeat", self.run_gym("new")[1])

    def test_screen_never_depends_on_later_bars(self):
        for seed in range(12):
            screens = []
            for later in ("50000,50100,49900,50000", "90000,99000,10,70000"):
                (gym.HOME / "session.json").unlink(missing_ok=True)
                self.one_day()
                screens.append(self.run_gym("new", "--seed", str(seed))[1])
                seen = json.loads((gym.HOME / "session.json").read_text())["seen"]
                self.one_day(later=later, after=seen)
                screens.append(self.run_gym("show")[1])
            self.assertEqual(screens[1], screens[3])
            self.assertIn(screens[1], screens[0])

    def test_used_and_incomplete_days_are_left_out(self):
        ny = ZoneInfo("America/New_York")
        self.write_days([datetime(2026, 7, d, 9, 30, tzinfo=ny) for d in (6, 7)])
        self.run_gym("new"); self.run_gym("skip"); self.run_gym("new"); self.run_gym("skip")
        self.assertEqual({t["day"] for t in gym.read_journal()}, {"2026-07-06", "2026-07-07"})
        self.one_day(bars=77)
        self.assertEqual(gym.load_days(), {})

    def test_order_that_cannot_fill_ends_the_drill(self):
        self.run_gym("new")
        self.one_day()
        self.run_gym("new", "--seed", "3")
        seen = json.loads((gym.HOME / "session.json").read_text())["seen"]
        self.one_day(later="40000,40100,39900,40000", after=seen)
        text = self.run_gym("trade", "long", "--stop", "990", "--target", "1020", "--reason", "testing a price jump")[1]
        self.assertIn("before the order could fill", text)
        self.assertEqual(self.run_gym("show")[0], 2)
        self.assertIn("0 trades", self.run_gym("progress")[1])

    def test_damaged_files_do_not_lock_the_learner_out(self):
        self.one_day()
        for name in ("session.json", "journal.json"):
            (gym.HOME / name).write_text('{"day": ')
        code, text = self.run_gym("new")
        self.assertEqual(code, 0)
        self.assertIn("set aside", text)
        self.assertTrue((gym.HOME / "journal.json.bad").exists())
        (gym.HOME / "session.json").write_text('{"day": "2020-01-01", "scale": 1, "seen": 9, "waits": 0}')
        self.assertEqual(self.run_gym("new")[0], 0)
        (gym.HOME / "journal.json").write_text('[{"day": "x", "action": "long"}, 5]')
        self.assertIn("0 trades", self.run_gym("progress")[1])

    def test_progress_verdicts_and_streak(self):
        def trades(values, **extra):
            return [{"day": str(i), "action": "long", "net_r": v, "cost_r": 0.1, "failed": [], **extra}
                    for i, v in enumerate(values)]
        for value, words in ((1, "above zero so far"), (-1, "a loss so far"), (0, "not clearly different")):
            gym.write_json("journal.json", trades([value + d for d in (0.5, -0.5)] * 50))
            self.assertIn(words, self.run_gym("progress")[1])
        journal = trades([0] * 4)
        journal[2]["failed"] = ["costs"]
        self.assertEqual(gym.clean_streaks(journal), (1, 2))
        gym.write_json("journal.json", trades([1, 1]) + trades([-9], repeat=True))
        self.assertIn("+2.00R in total", self.run_gym("progress")[1])

    def test_evidence_without_breakouts_is_a_plain_message(self):
        self.one_day()
        self.assertIn("enough breakouts", self.run_gym("evidence")[1])

    def test_download_saves_skips_missing_months_and_explains_failures(self):
        packed = io.BytesIO()
        with zipfile.ZipFile(packed, "w") as archive:
            archive.writestr("prices.csv", "1,2,3")
        missing = urllib.error.HTTPError("", 404, "", {}, None)
        with mock.patch("urllib.request.urlopen", side_effect=[missing, io.BytesIO(packed.getvalue())]):
            saved, absent = gym.download(2)
        self.assertEqual((len(saved), len(absent)), (1, 1))
        self.assertEqual((gym.HOME / "data" / f"BTCUSDT-5m-{saved[0]}.csv").read_text(), "1,2,3")
        for error in (http.client.IncompleteRead(b""), ConnectionResetError(), urllib.error.URLError("offline"),
                      urllib.error.HTTPError("", 500, "", {}, None)):
            with mock.patch("urllib.request.urlopen", side_effect=error):
                self.assertRaises(gym.GymError, gym.download, 1)

    def test_skip_is_recorded_without_a_result(self):
        self.one_day()
        self.run_gym("new")
        self.assertIn("0R", self.run_gym("skip")[1])
        self.assertIn("1 drill: 0 trades, 1 without", self.run_gym("progress")[1])

    def test_charts_fit_an_80_column_window(self):
        for bars in range(3, gym.BARS_PER_DAY + 1):
            text = gym.chart(flat(bars), {"you skipped": 100})
            self.assertLessEqual(max(map(len, text.splitlines())), 80)

    def test_months_cross_the_year(self):
        self.assertEqual(gym.last_months(2, date(2026, 1, 31)), ["2025-12", "2025-11"])


if __name__ == "__main__":
    unittest.main()
