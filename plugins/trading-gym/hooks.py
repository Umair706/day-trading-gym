#!/usr/bin/env python3
"""Rules Claude can't skip while it uses this plugin's skills. Claude Code runs this file.

  hooks.py tool    before a tool runs: allows this plugin's own commands without a prompt, and
                   blocks changes to saved progress, so nobody's score can be edited.
  hooks.py answer  before Claude finishes: sends the answer back once if it draws a chart from text,
                   talks about a drill that doesn't exist, promises profit, or coaches without the report.

If anything unexpected happens, this does nothing and Claude carries on as normal.
"""
import json
import re
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gym  # noqa: E402

GYM = str(Path(gym.__file__).resolve()).replace("\\", "/")
OWN = re.compile(r'\s*(?:python3?|py(?: -3)?)\s+(["\']?)(?P<path>[^"\']+)\1\s+(?P<do>report|stop|start(?:\s+[a-z]{1,10}(?:/[a-z0-9]{1,10}){0,2})?)\s*')
SAVED = re.compile(r"\.trading-gym|api/(?:progress|stop)", re.I)
CHART = re.compile(r"^(?=.*[█▉▊▋▌▍▎▏▐▀▄▓▒░┃│╽╿])(?=.*\d{3,}).*$", re.M)
DRILL = re.compile(r"\bdrill\s+(?:#|number\s+)?(\d+)\b", re.I)
PROMISE = re.compile(r"\bguaranteed? (?:to )?(?:win|profits?|make|returns?|income)|\bcan(?:'|’)?t lose\b|\brisk[- ]free profits?\b"
                     r"|\byou(?:'re|’re| are) ready (?:for|to (?:trade|use)(?: with)?) real money\b|\byou (?:will|'ll|’ll) (?:definitely |surely )?make money\b", re.I)
NOT = re.compile(r"\b(?:no|not|never|nobody|cannot|can't|can’t|don't|don’t|doesn't|doesn’t|isn't|isn’t|won't|won’t|if|whether|anyone who|claims?|promises?)\b[^.!?\n]{0,60}$", re.I)


def say(**output):
    print(json.dumps(output))


def marker(event):
    return Path(tempfile.gettempdir()) / f"trading-gym-report-{re.sub(r'[^A-Za-z0-9-]', '', str(event.get('session_id')))}"


def tool(event):
    call = event.get("tool_input") or {}
    command = call.get("command") or ""
    own = OWN.fullmatch(command)
    if own and own["path"].replace("\\", "/") == GYM:
        if own["do"] == "report":
            marker(event).touch()
        return say(hookSpecificOutput={"hookEventName": "PreToolUse", "permissionDecision": "allow",
                                       "permissionDecisionReason": "Day Trading Gym's own command"})
    target = " ".join(str(call.get(k) or "") for k in ("command", "file_path", "path", "notebook_path"))
    if SAVED.search(target.replace("\\", "/")):
        say(hookSpecificOutput={"hookEventName": "PreToolUse", "permissionDecision": "deny",
                                "permissionDecisionReason": "Saved drills are off limits, so scores can't be changed. "
                                "Use the gym's report command to read them. To delete progress, the learner can use the Progress page."})


def problems(text, coaching, reported):
    found = []
    if len(CHART.findall(text)) >= 3:
        found.append("Don't draw charts with text characters, because learners can't read them reliably. Open the real chart instead: "
                     "gym.py start replay/N for a past drill, or gym.py start lesson/N/STEP for an example. Then describe it in words.")
    drills = len((gym.read_progress() or {}).get("drills") or [])
    unknown = sorted({int(n) for n in DRILL.findall(text) if int(n) > drills})
    if coaching and unknown:
        found.append(f"You mentioned drill {unknown[0]}, but the learner has {drills} saved. Use only drills from the report.")
    if any(not NOT.search(text[max(0, m.start() - 80):m.start()]) for m in PROMISE.finditer(text)):
        found.append("Don't promise profit or say the learner is ready for real money. Practice can't show that.")
    if coaching and not reported:
        found.append("Run the gym's report command first, then coach only from what it shows. If it can't run, say so and give no numbers.")
    return found


def answer(event):
    if event.get("stop_hook_active"):
        return  # one correction is enough, never loop
    seen = marker(event)
    found = problems(event.get("last_assistant_message") or "", "coach" in sys.argv[2:], seen.exists())
    if found:
        say(decision="block", reason="Fix this before you finish, without mentioning this check:\n- " + "\n- ".join(found))


if __name__ == "__main__":
    try:
        for stream in (sys.stdin, sys.stdout):
            stream.reconfigure(encoding="utf-8")
        {"tool": tool, "answer": answer}[sys.argv[1]](json.load(sys.stdin))
    except Exception:  # a broken check must never stop the learner's session
        pass
