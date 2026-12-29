# Day Trading Gym: a free day trading course with Claude as your coach

**I built a free AI day trading course after researching more than 10 paid trading courses.**

Learn day trading by practising: 14 short lessons for beginners, and a [free day trading simulator](https://umair706.github.io/day-trading-gym/simulator.html) that replays real past market days.

### [▶ Start in your browser](https://umair706.github.io/day-trading-gym/)

Works on a phone or a computer. No sign-up, nothing to install, no real money. Want Claude to coach you? [Set up the plugin](#set-up-the-claude-code-plugin).

<img src="docs/demo.gif" width="320" alt="A drill: a hidden market day, a stop and target, then the result and the plan score">

The date is hidden, so you can't remember what happened next. After every trade, you find out **two things**: how the trade went, and how good your plan was. A good plan can lose and a bad plan can win, and learning to tell them apart is the point.

It's practice, not a trading bot. There are no signals and no broker.

## What you get

- **14 short lessons**, about 3 minutes each, in plain English.
- **Endless drills** on hidden Bitcoin, Ether and Solana days. Choose long, short, wait or skip, then drag your stop and target.
- **Quick read:** ten real charts in about 2 minutes, to train your eye.
- **Today's drill:** the same hidden day for everyone, with a result you can share.
- **The Lab:** test each strategy in the course on a year of prices, after costs. You see the losers too.
- **Warm-ups** that bring old questions back just before you'd forget them.
- **Claude as your coach.** It looks at your drills, opens the real chart of one, and gives you one habit to fix.

## The lessons

Read them here, or do them in the app with practice after each one.

1. [How to read a candlestick chart](https://umair706.github.io/day-trading-gym/lessons/how-to-read-a-candlestick-chart.html)
2. [Day trading risk management: stops, R and win rate](https://umair706.github.io/day-trading-gym/lessons/day-trading-risk-management.html)
3. [The opening range breakout, step by step](https://umair706.github.io/day-trading-gym/lessons/opening-range-breakout.html)
4. [Position size, leverage and trading costs](https://umair706.github.io/day-trading-gym/lessons/position-size-leverage-costs.html)
5. [Market orders, limit orders and slippage](https://umair706.github.io/day-trading-gym/lessons/market-orders-limit-orders-slippage.html)
6. [How to trade a pullback after a breakout](https://umair706.github.io/day-trading-gym/lessons/pullback-trading.html)
7. [The failed breakout, explained](https://umair706.github.io/day-trading-gym/lessons/failed-breakout.html)
8. [Trend, support and resistance for beginners](https://umair706.github.io/day-trading-gym/lessons/trend-support-resistance.html)
9. [When not to trade](https://umair706.github.io/day-trading-gym/lessons/when-not-to-trade.html)
10. [Do day trading strategies really work?](https://umair706.github.io/day-trading-gym/lessons/do-day-trading-strategies-work.html)
11. [Trading signals, gurus and funded accounts](https://umair706.github.io/day-trading-gym/lessons/trading-signals-gurus-funded-accounts.html)
12. [Trading psychology: limits, luck and warning signs](https://umair706.github.io/day-trading-gym/lessons/trading-psychology.html)
13. [How to review your trades with a journal](https://umair706.github.io/day-trading-gym/lessons/trading-journal.html)
14. [How to write a day trading plan](https://umair706.github.io/day-trading-gym/lessons/day-trading-plan.html)

## Does it make you a profitable trader?

I can't promise that. Most people who day trade lose money. In [one study in Brazil](https://quantpedia.com/retail-day-trading-is-an-uphill-battle/), 97% of those who kept going for more than 300 days did.

In my own test, [none of the three strategies in this course clearly made money](research/evidence.md#do-the-popular-strategies-work), and passing every plan check [didn't predict winning trades](research/evidence.md#do-the-plan-checks-predict-winning-trades). I teach them because clear rules are good for learning to plan, limit losses and stay out. Finding that out here is free.

Nothing here is financial advice.

## Get coached by Claude

**The easy way:** open **Progress** in the app and tap **Open in Claude**. It writes the message for you, and you can read it before you send it.

**In Claude Code:** the plugin lets Claude read your drills by itself and open the real chart of one. Set it up below.

## Set up the Claude Code plugin

The plugin isn't in Claude's plugin directory yet, so for now you install it from your own copy of this repo. It takes about 2 minutes.

**You need** [Claude Code](https://code.claude.com/docs/en/setup), [Git](https://git-scm.com/downloads) and [Python](https://www.python.org/downloads/) 3.9 or newer.

**1. Copy the repo to your computer.** Open a terminal in the folder where you want to keep it, then run:

```
git clone https://github.com/Umair706/day-trading-gym.git
cd day-trading-gym
```

No Git? Choose **Code**, then **Download ZIP** at the top of this page. Unzip it and open a terminal in that folder.

**2. Install the plugin from that folder:**

```
claude plugin marketplace add ./
claude plugin install trading-gym@day-trading-gym
```

**3. Start it.** Run `claude` to open Claude Code, then type:

```
/trading-gym:start
```

The gym opens in your browser. These are all the commands:

| Type this | What happens |
|---|---|
| `/trading-gym:start` | Opens the gym in your browser |
| `/trading-gym:coach` | Claude reviews your drills and picks one habit to fix |
| `/trading-gym:lesson 3` | Claude teaches a lesson as a conversation, in your language |

**Keep the folder.** The plugin runs from it, so it stops working if you move or delete it.

- **To update:** run `git pull` in the folder, then restart Claude Code.
- **To try it without installing:** run `claude --plugin-dir ./plugins/trading-gym` in the folder.
- **To run the gym without Claude:** run `python3 plugins/trading-gym/gym.py start` in the folder.
- **To remove it:** run `claude plugin uninstall trading-gym@day-trading-gym`, then `claude plugin marketplace remove day-trading-gym`. Then you can delete the folder. Your progress stays in `.trading-gym` in your home folder until you delete that too.

<details>
<summary><b>Something went wrong?</b></summary>

- **`claude` or `git` isn't found:** install it from the links above, then open a new terminal.
- **"Marketplace file not found", or a similar error:** you're probably in the wrong folder. Run `cd day-trading-gym` first. The folder should contain `README.md` and `plugins`.
- **"Plugin not found":** run both lines in step 2, in that order.
- **The commands don't appear:** type `/reload-plugins`, or restart Claude Code.
- **You moved the folder:** remove the plugin as above, then do step 2 again from the new place.
- **`python3` isn't found on Windows:** the gym can still open with `python`, but Claude's safety checks need `python3`. Installing Python from the Microsoft Store adds it.
- **Prices don't load:** your network or a blocker may be stopping `data.binance.vision`.

</details>

## How it was made

I read public outlines and reviews of 13 paid courses. I didn't buy or take them, and nothing is copied from them. I used Claude to help research and build this. Please check my work:

- [What the 13 courses cover, and how much I could see](research/courses.md)
- [Trader stories, studies and strategy tests](research/evidence.md)
- [How the course teaches, and the research behind it](research/learning.md)
- [The code that sets prices and scores](plugins/trading-gym/app/engine.js), and [its tests](tests/engine.test.js)

## Common questions

**Is it really free?** Yes. The price is $0, with no paid level, no sign-up and no ads.

**Who is it for?** Complete beginners, and anyone about to pay for a trading course who wants to try the ideas first. It isn't for people looking for signals or a trading bot.

**Do I need Claude?** No. The course works in your browser without any AI. Claude adds coaching on your own drills.

**Does it cover stocks?** The drills use Bitcoin, Ether and Solana prices. Stocks may behave differently.

## Good to know

- **Prices:** crypto on weekdays, 9:30 to 16:00 New York time.
- **Costs:** drills charge 0.05% each way. Yours may be higher.
- **Privacy:** there's no account and no tracking code. Progress stays in your browser. With the plugin, it's also saved in `.trading-gym` in your home folder. Prices download straight from Binance, and the online version is hosted by GitHub, so both can see your internet address.
- **The plugin** starts a small program on your computer that only your computer can reach. It stops by itself after 4 hours without use.
- **Rules Claude can't skip:** while you use the plugin's commands, [hooks](plugins/trading-gym/hooks.py) check Claude's work. They block any change to your saved scores. They also send an answer back once if Claude coaches without reading your drills, mentions a drill that doesn't exist, draws a chart out of text, or promises profit. They need `python3`, and run the gym's own commands without asking you each time.

Found a mistake or a confusing sentence? Please open an issue.

The lesson pages are made from the app's lessons: after changing one, run `node tools/build_pages.js`. Run the tests with `node --test tests/*.test.js` and `python3 -m unittest tests/test_gym.py`. Code and lessons are [MIT](LICENSE). Prices come from [Binance Vision](https://data.binance.vision/) under CC BY-NC-SA 4.0, for non-commercial use, and aren't included in this repo.
