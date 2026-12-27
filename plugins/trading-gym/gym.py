#!/usr/bin/env python3
"""Opens Day Trading Gym on this computer and keeps progress in a file Claude can read.

  gym.py start [page]   open the app in the browser (starts a small local server if needed),
                        for example: start replay/4, start lesson/3/2, start drill/breakout
  gym.py report         print the learner's progress for coaching
  gym.py stop           stop the local server

The app does all prices, fills and scores. Python 3.9+, standard library only.
"""
import http.client
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP = Path(__file__).resolve().parent / "app"
SAVED = Path(os.environ.get("TRADING_GYM_HOME", Path.home() / ".trading-gym")) / "progress.json"
PORT = int(os.environ.get("TRADING_GYM_PORT", 8737))
URL = f"http://127.0.0.1:{PORT}/"
ONLINE = "https://umair706.github.io/day-trading-gym/"
PAGE = re.compile(r"[a-z]{1,10}(/[a-z0-9]{1,10}){0,2}")
MAX_BODY = 5_000_000
IDLE_SECONDS = 4 * 3600  # the server stops itself when nobody has used it for this long
VERSION = json.loads((APP.parent / ".claude-plugin/plugin.json").read_text(encoding="utf-8"))["version"]


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".css": "text/css"}

    def allowed(self):
        """Only this app, on this computer. Blocks other websites from reading or writing progress."""
        self.server.last_used = time.time()
        hosts = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
        origin = self.headers.get("Origin")
        if self.headers.get("Host") in hosts and (origin is None or origin.split("//")[-1] in hosts):
            return True
        self.send_error(403)
        return False

    def reply(self, code, text=""):
        body = text.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        if not self.allowed():
            return
        if self.path == "/api/version":
            self.reply(200, json.dumps({"day-trading-gym": VERSION}))
        elif self.path == "/api/progress":
            self.reply(200, json.dumps(read_progress()))
        else:
            super().do_GET()

    def do_POST(self):
        if not self.allowed():
            return
        if self.path == "/api/stop":
            self.reply(200, "{}")
            threading.Thread(target=self.server.shutdown).start()
            return
        size = int(self.headers.get("Content-Length") or 0)
        if self.path != "/api/progress" or self.headers.get("Content-Type") != "application/json" or size > MAX_BODY:
            return self.reply(400, "{}")
        try:
            data = json.loads(self.rfile.read(size))
        except ValueError:
            return self.reply(400, "{}")
        if not isinstance(data, dict) or not isinstance(data.get("drills"), list):
            return self.reply(400, "{}")
        with self.server.saving:
            SAVED.parent.mkdir(parents=True, exist_ok=True)
            part = SAVED.with_suffix(".part")
            part.write_text(json.dumps(data), encoding="utf-8")
            part.replace(SAVED)
        self.reply(200, "{}")

    def log_message(self, *args):
        pass


def read_progress():
    try:
        data = json.loads(SAVED.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except (OSError, ValueError):
        return None


def running():
    """The version of the gym already on our port, "other" for another program, or None."""
    try:
        with urllib.request.urlopen(URL + "api/version", timeout=2) as reply:
            return json.loads(reply.read()).get("day-trading-gym", "other")
    except urllib.error.HTTPError:
        return "other"
    except (ValueError, AttributeError, http.client.HTTPException):
        return "other"
    except OSError:
        return None


def serve():
    server = ThreadingHTTPServer(("127.0.0.1", PORT), partial(Handler, directory=str(APP)))
    server.saving, server.last_used = threading.Lock(), time.time()

    def watch():
        while time.time() - server.last_used < IDLE_SECONDS:
            time.sleep(60)
        server.shutdown()
    threading.Thread(target=watch, daemon=True).start()
    server.serve_forever()


def stop():
    try:
        urllib.request.urlopen(urllib.request.Request(URL + "api/stop", data=b"", method="POST"), timeout=2).close()
    except OSError:
        pass


def start(page=""):
    if page and not PAGE.fullmatch(page):
        print("That page doesn't exist. Try: start replay/4, start lesson/3/2 or start progress")
        return 2
    address = URL + (f"#/{page}" if page else "")
    found = running()
    if found not in (None, "other", VERSION):  # an older copy from before an update
        stop()
        time.sleep(1)
        found = running()
    if found is None:
        flags = {"creationflags": 0x00000208} if os.name == "nt" else {"start_new_session": True}
        subprocess.Popen([sys.executable, str(Path(__file__).resolve()), "serve"],
                         stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **flags)
        for _ in range(30):
            time.sleep(0.1)
            found = running()
            if found:
                break
    if found != VERSION:
        print(f"The app couldn't start on this computer. Use the online version: {ONLINE}")
        return 1
    opened = webbrowser.open(address)
    print(f"Day Trading Gym is {'open in your browser' if opened else 'ready'}: {address}")
    print(f"No browser on this computer? Use the online version: {ONLINE}")
    return 0


def report():
    data = read_progress()
    if not data or not data.get("drills"):
        print("No drills saved yet. Open the app with start and play one.")
        print(f"Drills played on the online version stay in that browser. Its Progress page has a message to copy: {ONLINE}")
        return 0
    keep = ("action", "setup", "reason", "how", "net", "cost", "help", "played", "focus")
    print(json.dumps({
        "summary": data.get("summary"),
        "lessons_done": sorted(map(int, data.get("lessons", {}))),
        "learner_plan": data.get("plan", ""),
        "latest_drills_oldest_first": [
            {"drill": number, "see_it": f"{URL}#/replay/{number}",
             **{k: d[k] for k in keep if k in d}, "missed": [c["text"] for c in d.get("checks", []) if not c["ok"]]}
            for number, d in list(enumerate(data["drills"], 1))[-15:]],
    }, indent=1, ensure_ascii=False))
    return 0


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    command = sys.argv[1] if len(sys.argv) > 1 else "start"
    commands = {"start": start, "report": report, "stop": stop, "serve": serve}
    if command not in commands:
        print(__doc__)
        return 2
    return (start(*sys.argv[2:3]) if command == "start" else commands[command]()) or 0


if __name__ == "__main__":
    sys.exit(main())
