---
description: Set up Trading Gym by downloading a year of past market days for practice drills. Use on first run, or when a drill says there is no price data.
disable-model-invocation: true
allowed-tools: Bash(python3 "${CLAUDE_PLUGIN_ROOT}/engine/gym.py" *)
---

Run:

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/engine/gym.py" setup
```

If `python3` doesn't exist, try `python`. If the download fails, repeat the engine's message in plain words.

When it works, tell the learner in two or three sentences:
- how many past market days they now have, and that everything stays on their computer
- that there is no real money, no broker and no trade signals here
- to start with `/trading-gym:lesson 1`
