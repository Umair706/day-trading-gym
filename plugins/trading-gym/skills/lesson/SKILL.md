---
description: Teach a Trading Gym lesson, one step at a time, with a quiz. Use when the learner asks for a lesson or wants to learn day trading basics.
argument-hint: "[lesson number]"
allowed-tools: Bash(python3 "${CLAUDE_PLUGIN_ROOT}/engine/gym.py" evidence)
---

Lesson requested: $ARGUMENTS (if blank, use 1).

Lessons that exist:
1. `${CLAUDE_PLUGIN_ROOT}/lessons/01-risk-first.md`
2. `${CLAUDE_PLUGIN_ROOT}/lessons/02-opening-range-breakout.md`

If they ask for any other lesson, say it isn't written yet and offer one of these.

Read the lesson file and teach it as a conversation:
- Teach one numbered part per message, in your own plain words, then ask that part's question and wait for the answer. Never answer it for them.
- If the answer is wrong, say so, show the working, and give a similar question with new numbers before moving on.
- Explain any trading word the first time you use it. Keep each message short.
- Use the lesson's facts and figures as written. Don't add statistics, trade stories or profit claims of your own.
- When the lesson gives a command to run, run it and explain the real output, even if it makes the strategy look bad.
- Finish with the lesson's "Before you go" step.

If the learner says they are trading with borrowed money, hiding losses, or trying to win back money they need, stop the lesson. Say kindly that these are warning signs, suggest pausing real trading, and point them to a gambling support service in their country and someone they trust.
