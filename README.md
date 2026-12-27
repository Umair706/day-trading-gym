# Day Trading Gym

**I built a free AI day trading course after researching more than 10 paid trading courses.**

You trade real past market days with the date hidden. Claude is your coach, and a small program keeps the score. No real money, no broker, no signals, and it isn't a trading bot.

*I read public outlines and reviews of 13 courses. I didn't buy or take them. [See what I found](research/courses.md).*

## What a drill looks like

You see the start of a real day and choose: **long** (bet it rises), **short** (bet it falls), **wait** or **skip**. Then the day plays out.

```
 1006.71                                         █
 1005.06                                         █
 1003.42 ··│···│·│·····························█·█· stop
 1001.77 █ ░ ░ █ ░                             █
 1000.12 █   │ │ ░               │     │     █ █
  998.47 │     │ ░ │ █ █ ░     █ ░ ░ █ ░ │ █ █
  996.83 ······│·░·█·█·│·░·░·█·█···│·│·░·░·█·│····· entry
  995.18           │ │   │ ░ █
  993.53                   │ │

RESULT: Stopped out at 11:15.
  Trade -$100, costs -$14, total -$114

DECISION: 5 of 5 plan checks passed
  ✓ A candle had closed below the opening range
  ✓ Target was 2.0 times the risk
  ✓ Costs would take about 0.14R
```

*Real output, shortened. R is the amount you planned to risk.*

A tidy plan that still lost money. That's the point: you learn to judge your plan and your result separately.

## Start

You need a computer, [Python](https://www.python.org/downloads/) 3.9 or newer, and [Claude Code](https://code.claude.com/docs/en/quickstart). The course is free. Claude Code itself needs a paid Claude plan or an API account.

**1.** Open Claude Code and paste:

```
/plugin install trading-gym --marketplace Umair706/day-trading-gym
```

**2.** Download a year of past prices:

```
/trading-gym:setup
```

**3.** Start learning:

```
/trading-gym:lesson 1
```

If Claude Code asks to run `gym.py`, that's the program that keeps score. You can choose the option that stops it asking again.

<details>
<summary><b>Something went wrong?</b></summary>

- **"Plugin not found in any configured marketplace":** Claude Code doesn't know this repo yet. Paste the whole line from step 1, including `--marketplace` and what follows.
- **The install line isn't accepted:** run `claude update` in your terminal, then try again.
- **The `/trading-gym` commands don't appear:** type `/reload-plugins`, or restart Claude Code.
- **Python isn't found on Windows:** install it from python.org, tick "Add python.exe to PATH", and open a new terminal.
- **"Python has no time zone data" on Windows:** run `python -m pip install tzdata`.

</details>

## What's inside

This is an early version: two lessons, plus as many drills as you like.

| Type this | What you get |
|---|---|
| `/trading-gym:lesson 1` | Risk first: stops, position size, leverage and costs |
| `/trading-gym:lesson 2` | One full strategy, and a real test of whether it works |
| `/trading-gym:drill` | A hidden past day to trade, with your plan checked |
| `/trading-gym:progress` | Your habits, your clean-plan streak and your results |

## Does the strategy make money?

Not in my test. On 261 past Bitcoin days, the lesson 2 strategy averaged a small gain before costs and a loss after them. You run the same test yourself in lesson 2.

I teach it because its clear rules are good for practice. In the paid course outlines I could read, I found no mention of a test like this.

## Will this make me a profitable trader?

I can't promise that. Most people who day trade lose money. In [one study in Brazil](https://quantpedia.com/retail-day-trading-is-an-uphill-battle/), 97% of those who kept going for more than 300 days did.

This course helps you practise planning and reviewing trades without paying the market to learn. Passing every plan check doesn't predict a winning trade. [I tested that too](research/evidence.md#do-the-plan-checks-predict-winning-trades). Nothing here is financial advice.

## Good to know

- **Prices:** Bitcoin on weekdays, 9:30 to 16:00 New York time. Stocks may behave differently.
- **Costs:** drills charge 0.05% each way. Yours may be higher.
- **Privacy:** prices and trades are saved in `.trading-gym` in your home folder. Claude sees your answers and what the drills print.
- **Hidden dates:** Claude is told not to look up the hidden day, but the file is on your computer.
- **How it was made:** I used Claude to help research and build this. The sources are linked so you can check them.

## Check my work

- [What the 13 courses cover, and how much I could see](research/courses.md)
- [Trader stories, studies and tests](research/evidence.md)
- [The program that sets prices and scores](plugins/trading-gym/engine/gym.py), and [its tests](tests/test_gym.py)

Found a mistake? Please open an issue.

Code and lessons are [MIT](LICENSE). Prices are downloaded from [Binance Vision](https://data.binance.vision/) under CC BY-NC-SA 4.0, for non-commercial use.
