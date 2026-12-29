# Day Trading Gym for Claude Code

A free day trading course for beginners, with Claude as your coach. It opens in your browser and has 14 short lessons, practice drills on hidden past market days, and a strategy tester. There's no real money and there are no signals.

Install it from a copy of the repo. In a terminal, run:

```
git clone https://github.com/Umair706/day-trading-gym.git
cd day-trading-gym
claude plugin marketplace add ./
claude plugin install trading-gym@day-trading-gym
```

Then open Claude Code with `claude`. Keep the folder, because the plugin runs from it. [Updating, removing and fixing problems](https://github.com/Umair706/day-trading-gym#set-up-the-claude-code-plugin)

| Type this | What happens |
|---|---|
| `/trading-gym:start` | Opens the gym in your browser |
| `/trading-gym:coach` | Claude reviews your drills and picks one habit to fix |
| `/trading-gym:lesson 3` | Claude teaches a lesson as a conversation, in your language |

It needs [Python](https://www.python.org/downloads/) 3.9 or newer. Your progress is saved in `.trading-gym` in your home folder. Prices download from Binance.

It teaches planning and risk, and doesn't promise profit. Most people who day trade lose money.

[Main page and sources](https://github.com/Umair706/day-trading-gym) · [Use it without Claude](https://umair706.github.io/day-trading-gym/)
