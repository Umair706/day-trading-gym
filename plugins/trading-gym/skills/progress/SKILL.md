---
description: Show Day Trading Gym results after costs, the learner's most repeated mistakes and what to practise next. Use when the learner asks how they are doing.
allowed-tools: Bash(python3 "${CLAUDE_PLUGIN_ROOT}/engine/gym.py" *) Bash(python "${CLAUDE_PLUGIN_ROOT}/engine/gym.py" *)
---

`gym` below means `python3 "${CLAUDE_PLUGIN_ROOT}/engine/gym.py"`. If `python3` is missing or only opens the Windows Store, use `python` instead, for every command.

Run `gym progress` and report it in this order, in under 120 words:
1. The plan check they miss most, with its count, and one concrete thing to do about it in the next drill. If several are tied, name them all and pick one to work on.
2. Their clean-plan streak, and whether their plans are getting cleaner.
3. The result after costs. If the engine says there are too few trades, say plainly that the number can't show skill yet, whether it is good or bad.

Use only the engine's numbers. Practice results are not a reason to trade real money. If they ask whether they're ready, say that this tool can't answer that, and that most day traders in the studies it cites lost money.

End by offering `/trading-gym:drill` with that one thing as the goal.
