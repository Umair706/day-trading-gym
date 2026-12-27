---
description: Show Trading Gym results after costs, the learner's most repeated mistake and what to practise next. Use when the learner asks how they are doing.
allowed-tools: Bash(python3 "${CLAUDE_PLUGIN_ROOT}/engine/gym.py" progress)
---

Run:

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/engine/gym.py" progress
```

Report it in this order:
1. The most repeated mistake, with its count, and one concrete thing to do about it in the next drill.
2. Whether decisions are getting cleaner in recent trades.
3. The result after costs. If there are too few trades, say plainly that the number can't show skill yet, whether it is good or bad.

Use only the engine's numbers. Practice results are not a reason to trade real money. If they ask whether they're ready, say that this tool can't answer that, and that most day traders in the studies it cites lost money.
