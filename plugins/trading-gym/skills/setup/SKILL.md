---
description: Set up Day Trading Gym by downloading a year of past market days for practice drills. Use on first run, or when a drill says there is no price data.
disable-model-invocation: true
allowed-tools: Bash(python3 "${CLAUDE_PLUGIN_ROOT}/engine/gym.py" *) Bash(python "${CLAUDE_PLUGIN_ROOT}/engine/gym.py" *)
---

`gym` below means `python3 "${CLAUDE_PLUGIN_ROOT}/engine/gym.py"`. If `python3` is missing or only opens the Windows Store, use `python` instead, for every command.

Run `gym setup`.

- If neither `python3` nor `python` works, tell them to install Python from https://www.python.org/downloads/ (on Windows, tick "Add python.exe to PATH"), then open a new terminal and try again.
- If the engine says time zone data is missing, tell them what it's for and offer to run the command it gives.
- If the download fails, repeat the engine's message in plain words.

When it works, tell the learner in two or three sentences:
- how many past market days they now have, and that prices and trades are saved on their computer
- that there is no real money, no broker and no trade signals here
- to start with `/trading-gym:lesson 1`
