---
description: Open Day Trading Gym, the free beginner day trading course and practice simulator, in the learner's browser. Use when they want to learn day trading, start the course, practise or paper trade without real money, drill, or test a strategy.
allowed-tools: Bash(python3 "${CLAUDE_PLUGIN_ROOT}/gym.py" *) Bash(python "${CLAUDE_PLUGIN_ROOT}/gym.py" *)
hooks:
  PreToolUse:
    - matcher: "Bash|PowerShell|Read|Edit|Write|NotebookEdit|Grep|Glob"
      hooks:
        - type: command
          command: python3
          args: ["${CLAUDE_PLUGIN_ROOT}/hooks.py", "tool"]
          timeout: 10
  Stop:
    - hooks:
        - type: command
          command: python3
          args: ["${CLAUDE_PLUGIN_ROOT}/hooks.py", "answer"]
          timeout: 10
---

Run this once, and nothing else first:

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/gym.py" start
```

If `python3` is missing or only opens the Windows Store, use `python` instead. If there is no Python, or this is a remote or cloud session, give them the online version instead: https://umair706.github.io/day-trading-gym/

Then say, in two or three short sentences: the gym is open in their browser (give the link it printed), lessons and drills run there instantly, and after a few drills they can come back and type `/trading-gym:coach` for personal feedback. Don't run the drills in the chat, and never draw charts with text characters.

To open one page, add it to the command: `start drill/breakout`, `start daily`, `start read`, `start lab`, `start progress`, `start lesson/3`, or `start replay/4` for a past drill.
