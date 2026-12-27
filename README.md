# Trading Gym

**I researched 13 paid trading courses, then built a free one you practise inside Claude.**

Trade real past market days with the date hidden. Claude coaches your decisions, and code keeps the score. No real money, no broker, no signals.

```
 1005.84 ·│···│···· range high
 1004.68  █░│█░█░
 1003.51 ██░██░█░
 1002.35 █ ░█  │░│
 1001.19 █      │░
 1000.03 █·······░░ range low
  998.86          ░
  997.70          │

Time 10:20 New York. Price 998.35, below the opening range.
Choose: long, short, wait or skip.
```

## Start

You need [Claude Code](https://code.claude.com/docs) and Python 3.9 or newer.

```bash
claude plugin marketplace add Umair706/day-trading-gym
claude plugin install trading-gym@day-trading-gym
```

Then, inside Claude Code:

| Command | What it does |
|---|---|
| `/trading-gym:setup` | Downloads a year of past market days to your computer |
| `/trading-gym:lesson 1` | Risk first: stops, position size and costs |
| `/trading-gym:lesson 2` | One full strategy, and whether it really works |
| `/trading-gym:drill` | Trade a hidden past day and get your decision judged |
| `/trading-gym:progress` | Your results after costs and your most repeated mistake |

## What makes it different

- **You practise, not just watch.** Every drill is a real past day, played forward step by step.
- **Your decision and your result are judged separately.** A lucky win can still be a bad trade.
- **Code keeps the score, not AI.** Claude teaches. A small Python program works out every price, fill and result.
- **It shows when a strategy fails.** Lesson 2 tests its own strategy on every day you downloaded, after costs and against a coin flip.

## The honest part

Most people who day trade lose money. In [one study](https://quantpedia.com/retail-day-trading-is-an-uphill-battle/), 97% of those who kept at it for more than 300 days did. This course can teach you to plan and review trades. It can't promise you'll make money, and nothing here is financial advice.

## The research

I studied public course outlines, sales pages, reviews and court records. I didn't buy or take the courses, and nothing is copied from them. See [what each course teaches and what I could see](research/courses.md) and [the trader stories and evidence](research/evidence.md).

## Good to know

- This is an early test version with two lessons.
- Drills use Bitcoin prices during US stock market hours, 9:30 to 16:00 New York. Stocks may behave differently.
- Practice costs are set at 0.05% each way. Your real costs may be higher.
- Prices come from [Binance Vision](https://data.binance.vision/) under CC BY-NC-SA 4.0, for non-commercial use. They're downloaded to your computer and aren't included in this repo.
- Your trades are saved in `.trading-gym` in your home folder and never uploaded by this plugin. Claude sees what the drills print.

## Run the tests

```bash
python3 -m unittest tests/test_gym.py
```

Code and lessons: [MIT](LICENSE).
