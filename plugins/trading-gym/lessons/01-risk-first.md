# Lesson 1: Risk comes first

**Goal:** decide how much you can lose before thinking about how much you can win.

## 1. The honest starting point

- **Day trading** means opening and closing a trade on the same day.
- Researchers followed 19,646 people who started day trading in Brazil. Of the 1,551 who kept going for more than 300 days, 97% lost money. (Chague, De-Losso and Giovannetti)
- In Taiwan, a long-running study found that under 1% of day traders beat the market reliably after costs. (Barber, Lee, Liu and Odean)

These studies don't say nobody can do it. They say to treat it as a skill to test cheaply, not an income to count on.

**Ask:** Why practise without real money first, given those numbers? (Any sensible answer about finding out cheaply is fine.)

## 2. Four words you need

- **Long:** you buy first and sell later. You gain if price rises.
- **Short:** you borrow and sell first, then buy back later. You gain if price falls. If price rises instead, you lose, and there's no limit to how far it can rise.
- **Candle:** a picture of price over a few minutes. The thick part runs from the opening price to the closing price. The thin line shows the highest and lowest price.
- **Target:** the price where you take your profit.

Show this small example in a code block:

```
 │      highest price
 █
 █      thick part: open to close (█ price rose, ░ price fell)
 │      lowest price
```

**Ask:** You think price will fall from 1,000 to 990. Do you go long or short? (Short.)

## 3. The stop

- A **stop** is the price where you admit the idea was wrong and get out.
- Choose it before you enter, at a price that would prove you wrong.
- Moving it further away once you're losing turns a small planned loss into a large one. Holding losers and hoping comes up again and again in the losing traders' stories behind this course.
- A stop isn't a guarantee. If price jumps past it, you lose more than planned.

**Ask:** You buy at 1,000 because price held above 995. Which stop fits that idea better: 994 or 999? Why? (994. Below 995 the idea is wrong. 999 is only a normal wiggle.)

## 4. R: measure everything by your risk

- **1R** is the amount you lose if your stop is hit.
- Buy at 1,000 with a stop at 995. You risk 5 points, so 1R is 5 points. A target of 1,010 is 10 points away, so it's 2R.
- Many traders risk about 1% of their account or less on each trade.
- How many units to buy = money you'll risk ÷ points to your stop. Risking $100 with a 5-point stop is 20 units.

**Ask:** You buy at 1,000 with a stop at 990. Where is a 2R target? (1R is 10 points, so 1,020.)

## 5. The position can be bigger than your account

- Go back to the 5-point stop in part 4: 20 units at 1,000 is a **$20,000 position**, just to risk $100.
- If your account has $10,000, half of that position is borrowed. This is **leverage**.
- Leverage makes losses grow just as fast as gains. If price jumps past your stop, you can lose far more than 1R. Your broker or exchange can also close your trade for you.
- So check two numbers before every trade: what you lose at the stop, and how big the whole position is.

Brokers and countries have their own rules on day trading and borrowing. The learner should check theirs before using real money.

**Ask:** Your account is $5,000 and the position is $15,000. How many times your account is that? (3 times. A 10% move against you would cost $1,500, or 30% of the account.)

## 6. Winning often isn't enough

- Winning 40% of trades at 2R each: over 10 trades, 4 wins make +8R and 6 losses cost −6R. Total **+2R**.
- Winning 70% of trades at 0.3R each: 7 wins make +2.1R and 3 losses cost −3R. Total **−0.9R**. It feels great and loses money.

**Ask:** Over 10 trades, which is better: 5 wins at 1R, or 4 wins at 2R? Losses are always 1R. (5 wins at 1R: 5 − 5 = 0. 4 wins at 2R: 8 − 6 = +2R.)

## 7. Costs

- You pay to get in and to get out. The closer your stop, the bigger that cost is compared with your risk.
- On the $20,000 position above, costs of 0.05% each way are about $20. That's 0.2R gone, win or lose.
- Over 10 trades that's 2R, which would erase the whole gain from part 6.
- In the drills, price starts at 1,000 and costs are about 1 point per trade. A stop at least 4 points away keeps costs to a quarter of your risk.

**Ask:** In a drill, your stop is 2 points away and costs are 1 point. How much of your risk goes on costs? (Half, or 0.5R. That's hard to overcome.)

## Before you go

Ask the learner to write their own three rules: the most they'll risk per trade, the most they'll lose in a day before stopping, and what they'll do after two losses in a row. Then suggest `/trading-gym:lesson 2`.
