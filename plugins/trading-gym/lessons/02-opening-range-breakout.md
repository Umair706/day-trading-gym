# Lesson 2: The opening range breakout, and whether it works

**Goal:** learn one complete strategy, then see its real results before believing in it.

## 1. The idea

- The **opening range** is the highest and lowest price in the first few minutes. Here it's the first 15 minutes, 9:30 to 9:45 in New York.
- Price leaving that range may show which side is in control for the day.
- A **breakout** is a 5-minute candle that closes outside the range. Poking outside and coming back doesn't count.

**Ask:** The range is 1,000 to 1,006. A candle reaches 1,008 but closes at 1,005. Is that a breakout? (No. It closed inside.)

## 2. The plan

- **Enter** in the breakout's direction, after the candle closes.
- **Stop** on the other side of the range, or at a nearer price that would prove you wrong.
- **Target** 1.5 to 5 times the risk. This is a rule of thumb, not a law.
- **Out** by the end of the day, whatever happens.

For a short, turn it upside down: price closes below the range, the stop goes above it, and the target is below.

**Ask:** Range 1,000 to 1,006, entry 1,007 going long, stop 1,000. What is 1R, and where is a 2R target? (1R is 7. Target is 1,021.)

## 3. When not to trade

- **No breakout:** price is still inside the range. Waiting is a decision.
- **Back inside:** price broke out, then came back into the range. The breakout may have failed. Some traders wait for it to break out again.
- **Too late:** price has already run further than the height of the range. You'd be chasing, with a far stop and less room left.
- **Too expensive:** the stop is so close that costs take more than about a quarter of your risk.

These are common habits, and they keep a plan tidy. They aren't proof of profit: in our own test, avoiding "too late" trades didn't clearly improve results.

**Ask:** Range 1,000 to 1,006. Price is now 1,016. Take the breakout? (No. It's 10 points past a 6-point range.)

## 4. Does it work?

Before running anything, ask the learner to guess the average result per trade after costs. Then run:

```
gym evidence
```

Explain the real output:
- Compare the results before and after costs. Small costs can turn a gain into a loss.
- "Likely" shows the range the true average probably sits in. If it includes zero, the data can't show that the rule makes money.
- Compare it with the coin flip, which enters at the same times but picks long or short at random. A real edge should clearly beat it, and also make money after costs.
- The drills use 0.05% each way. Many beginners pay more, so look at the 0.10% line too.

Other people's tests say something similar. A 2023 paper reported strong results on the Nasdaq for a related opening-range rule with different entry rules. An independent test matched it on the Nasdaq before costs. Across five stock indexes, no market was clearly different from zero after costs (Krueger Algorithms, 2015 to 2026 data).

Also say this: Bitcoin trades all day and night, so it has no true market open at 9:30. Results on stocks could be different, better or worse.

**Ask:** Would you put real money on this rule from what you just saw? Why? (Look for costs, uncertainty, or the coin-flip comparison.)

## 5. So why learn it?

It gives you a clear entry, stop, target and reasons to stay out. That makes it good for practising discipline, and that's what the drills check. A strategy still has to prove itself separately.

## Before you go

Suggest `/trading-gym:drill`, with one goal for the first five drills: pass every plan check. Ignore the profit for now.
