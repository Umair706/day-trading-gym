"""Tests for the local server and the rules Claude Code enforces (hooks)."""
import json
import os
import socket
import subprocess
import sys
import tempfile
import unittest
import urllib.error
import urllib.request
from pathlib import Path

GYM = Path(__file__).parents[1] / "plugins/trading-gym/gym.py"


class LocalServer(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        self.env = {**os.environ, "TRADING_GYM_HOME": tmp.name, "TRADING_GYM_PORT": str(port), "BROWSER": "true", "PYTHONIOENCODING": "utf-8"}
        self.url = f"http://127.0.0.1:{port}/"

    def gym(self, *command):
        return subprocess.run([sys.executable, str(GYM), *command], env=self.env, capture_output=True, text=True, encoding="utf-8", timeout=20)

    def ask(self, path, data=None, **headers):
        body = None if data is None else json.dumps(data).encode()
        request = urllib.request.Request(self.url + path, data=body, headers={"Content-Type": "application/json", **headers})
        try:
            with urllib.request.urlopen(request, timeout=5) as reply:
                return reply.status, reply.read().decode()
        except urllib.error.HTTPError as err:
            return err.code, ""

    def test_start_save_report_and_stop(self):
        self.assertIn("No drills saved", self.gym("report").stdout)
        self.addCleanup(self.gym, "stop")
        self.assertEqual(self.gym("start").returncode, 0)
        self.assertEqual(self.gym("start").returncode, 0)  # a second start reuses the first
        self.assertIn("Day Trading Gym", self.ask("")[1])
        drill = {"action": "long", "net": -1.1, "checks": [{"id": "room", "ok": False, "text": "Too close é"}]}
        self.assertEqual(self.ask("api/progress", {"v": 1, "drills": [drill], "lessons": {"1": True}})[0], 200)
        report = json.loads(self.gym("report").stdout)
        self.assertEqual(report["latest_drills_oldest_first"][0]["missed"], ["Too close é"])
        self.assertEqual(json.loads(self.ask("api/progress")[1])["drills"], [drill])
        self.assertIn("#/replay/1", self.gym("start", "replay/1").stdout)
        self.assertEqual(self.gym("start", "replay/1;x").returncode, 2)
        self.gym("stop")
        self.assertRaises(OSError, self.ask, "")

    def test_other_websites_and_bad_data_are_refused(self):
        self.addCleanup(self.gym, "stop")
        self.gym("start")
        good = {"v": 1, "drills": []}
        self.assertEqual(self.ask("api/progress", good, Origin="https://example.com")[0], 403)
        self.assertEqual(self.ask("api/progress", Host="example.com")[0], 403)
        self.assertEqual(self.ask("api/progress", good, **{"Content-Type": "text/plain"})[0], 400)
        self.assertEqual(self.ask("api/progress", ["x"])[0], 400)
        self.assertEqual(self.ask("../gym.py")[0], 404)


class Rules(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        (self.home / "progress.json").write_text(json.dumps({"v": 1, "drills": [{}, {}, {}]}), encoding="utf-8")
        self.env = {**os.environ, "TRADING_GYM_HOME": tmp.name, "TMPDIR": tmp.name, "TEMP": tmp.name}

    def hook(self, *args, raw=None, **event):
        text = raw if raw is not None else json.dumps({"session_id": "s1", **event})
        done = subprocess.run([sys.executable, str(GYM.with_name("hooks.py")), *args], input=text, env=self.env,
                              capture_output=True, text=True, encoding="utf-8", timeout=20)
        self.assertEqual((done.returncode, done.stderr), (0, ""))
        return json.loads(done.stdout) if done.stdout else {}

    def permission(self, **call):
        return self.hook("tool", tool_input=call).get("hookSpecificOutput", {}).get("permissionDecision")

    def test_only_the_gyms_own_commands_skip_the_prompt(self):
        for command in (f'python3 "{GYM}" report', f'python "{GYM}" start', f"python3 {GYM} start replay/4"):
            self.assertEqual(self.permission(command=command), "allow", command)
        for command in (f'python3 "{GYM}" report; rm -rf x', f'python3 "{GYM}" start $(whoami)', f'python3 "{GYM}" serve',
                        'python3 "/tmp/gym.py" report', f'python3 "{GYM}" report\nls', "ls"):
            self.assertIsNone(self.permission(command=command), command)

    def test_saved_drills_cannot_be_touched(self):
        for call in ({"file_path": "/home/x/.trading-gym/progress.json"}, {"command": "rm -r ~/.trading-gym"},
                     {"command": "curl 127.0.0.1:8737/api/progress"}, {"file_path": "C:\\Users\\x\\.trading-gym\\progress.json"}):
            self.assertEqual(self.permission(**call), "deny", call)
        self.assertIsNone(self.permission(file_path="/home/x/notes/progress.json"))

    def verdict(self, text, *args, **event):
        return self.hook("answer", *args, last_assistant_message=text, **event).get("reason", "")

    def test_bad_answers_are_sent_back_once(self):
        chart = "\n".join(f"{p}.50 ··│█░ █" for p in (1003, 1002, 1001))
        self.assertIn("Don't draw charts", self.verdict(chart))
        self.assertEqual(self.verdict(chart, stop_hook_active=True), "")
        for text in ("You're ready for real money.", "This setup is guaranteed to win.", "You can't lose with this."):
            self.assertIn("promise profit", self.verdict(text), text)
        for text in ("This isn't guaranteed to win.", "I can't tell whether you're ready for real money.", "Nice work. Set a goal for the next 5 drills.",
                     "| Check | Missed |\n|---|---|\n| Stop | 3 |", "Loading ███░░ 60%"):
            self.assertEqual(self.verdict(text), "", text)

    def test_coaching_needs_the_report_and_real_drills(self):
        self.assertIn("report command first", self.verdict("Your stops are too close.", "coach"))
        self.permission(command=f'python3 "{GYM}" report')
        self.assertEqual(self.verdict("In drill 3 your stop was too close. Do 5 more drills.", "coach"), "")
        self.assertIn("drill 7", self.verdict("In drill 7 your stop was too close.", "coach"))

    def test_broken_input_never_stops_the_session(self):
        for raw in ("", "nope", "[]", '{"tool_input": 5}'):
            self.assertEqual(self.hook("tool", raw=raw), {})
            self.assertEqual(self.hook("answer", raw=raw), {})


if __name__ == "__main__":
    unittest.main()
