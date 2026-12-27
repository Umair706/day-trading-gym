# Trader stories and evidence

Checked on 27 December 2026.

I used Claude to help find and read these sources.

**Reddit:** I couldn't open it from those tools, so nothing here comes from Reddit. I used trading forums, interviews, newsletters and news reports instead.

## Trader stories

None of the profit claims below were verified. I looked for what people did, not how much they said they made.

| Who | What happened | What changed or went wrong | Source |
|---|---|---|---|
| Brian Lee | Blew up his account in year two | Added a maximum daily loss in year three. Reports only 26% winners, with average wins of 6R | [Interview notes](https://retailtradersrepository.substack.com/p/brain-lee-chat-with-traders-interview) |
| Kristjan (Qullamaggie) | Blew up several early accounts | Focused on one breakout setup and studied thousands of past charts | [Interview notes](https://tradingresourcehub.substack.com/p/interview-qullamaggie-chat-with-traders-part2) |
| Lukas Frohlich | Used too much leverage early, with random setups | Built a database of past setups and set stops from it | [Interview notes](https://retailtradersrepository.substack.com/p/lukas-frohlich-the-short-bear-chat) |
| David Chapman | Lost his whole account on his first trade | Calls backtesting before trading the turning point | [Interview](https://retailcapital.substack.com/p/interview-with-theedavidchap-you) |
| Smita | Risked half her money on one "sure thing", and took 15 to 20 trades in some weeks | 1 to 2% risk, stops set before entry, a journal, fewer trades | [Newsletter](https://theequityecho.substack.com/p/12-trading-tips-that-saved-me-from) |
| TJ Stubbs | Blew up an account trying to win losses back | Rules set in advance, smaller risk | [Newsletter](https://lighttrades.substack.com/p/blown-account-stronger-mind) |
| "speedo" | Blew up three accounts before becoming consistent | No method given | [Elite Trader forum](https://www.elitetrader.com/et/threads/advice-i-want-to-day-trade-career.311932/page-7) |
| Chris Gawor | Made about £80,000 in two days, later owed £145,000 | Hid his losses and borrowed to keep going. He describes it as an addiction | [NPR](https://www.npr.org/transcripts/nx-s1-5653358) |

**The pattern:** the losing stories repeat the same things: too much risk on one trade, holding losers, too many trades, and trying to win money back. The recovery stories repeat risk limits, one well-studied setup and written review.

**The catch:** people who failed and quit rarely give interviews, so stories make success look more common than it is.

## A trade example

SMB Capital's blog describes a short trade in DSW shares on 28 August 2014. The stock jumped on earnings, failed to pass about $32.25 and fell. The trader risked about 30 cents a share to make slightly over $1. It was a demo account and the result is self-reported. [Source](https://www.smbtraining.com/blog/the-first-trade-we-teach-an-example-with-dsw)

It's useful because it has a level, a reason and a limited risk. It doesn't show that the setup works over many trades. I found no successful trade example with independent proof.

## Trading signals

- DayTrading.com followed 112 signals from 7 groups for four weeks. 46% won, or 62% if deleted losing calls were left out. 74% had no stop when posted. It's a small sample. [Source](https://www.daytrading.com/about-us/media/signals-groups)
- A signal-copying company looked at 137 results from its own users. 42% were in profit, and 37% on live or prop-firm accounts. It sells copying software. [Source](https://telegramtometatrader.com/articles/is-copy-trading-profitable-137-followers-results)

**Decision:** Day Trading Gym gives no signals.

## How many day traders make money?

- **Brazil:** 97% of the 1,551 people who day traded for more than 300 days lost money. [Summary](https://quantpedia.com/retail-day-trading-is-an-uphill-battle/)
- **Taiwan:** in a typical year about 13% made a profit after fees. Under 1% could be expected to beat the market reliably after costs. [Paper](https://faculty.haas.berkeley.edu/odean/papers/day%20traders/Day%20Trading%20Skill%20110523.pdf)
- **Topstep:** 16.8% of its 2025 evaluations were passed, and 33.3% of funded traders received a payout. [Summary of firm figures](https://thepropjournalist.com/analysis/prop-firm-pass-rates/)

## Do the popular strategies work?

- **Opening range breakout:** an independent test covering 2015 to 2026 matched a 2023 paper on the Nasdaq before costs. Results on the other four indexes were lower. After costs, no market was clearly different from zero. That rule enters earlier than ours, so it's related but not the same. [Source](https://kruegeralgorithms.com/en/research/opening-range-breakout-paper-replication)
- **Intraday momentum on SPY:** one replication matched the original paper, then found an 8.1% loss from September 2025 to August 2026. [Source](https://testedalpha.com/en/research/ssrn-4824172-spy-noise-area-intraday-momentum)
- **Our own test:** each setup from the course on 261 Bitcoin weekdays, December 2025 to November 2026, with a target of 2 times the risk. The likely range is in brackets.

| Setup | Trades | No costs | 0.05% each way | 0.10% each way |
|---|---|---|---|---|
| Breakout | 259 | +0.08R (−0.06 to +0.22) | −0.06R (−0.20 to +0.09) | −0.19R (−0.34 to −0.05) |
| Pullback | 177 | +0.11R (−0.07 to +0.30) | −0.10R (−0.28 to +0.08) | −0.31R (−0.50 to −0.13) |
| Failed breakout | 198 | +0.07R (−0.11 to +0.25) | −0.17R (−0.35 to +0.01) | −0.41R (−0.60 to −0.22) |

None of them clearly made money, even without costs. At the higher cost, all three clearly lost. You can run this yourself in the Lab.

## Do the plan checks predict winning trades?

No. I tried about 31,000 random plans on the same days:

| Plans | Before costs | After costs at 0.05% each way |
|---|---|---|
| Passed every check | −0.06R (−0.12 to +0.02) | −0.18R (−0.24 to −0.10) |
| Missed at least one | −0.01R (−0.02 to +0.01) | −0.22R (−0.24 to −0.20) |

Neither group made money, and the difference isn't clear. The checks train tidy planning and limited losses. They aren't an edge. The exact numbers depend on how the random plans are made, so [run or change the test yourself](plan_checks_test.js).

## Does practice with feedback help?

One online experiment with 132 people showed half of them a message, made to look personal, about a common mistake: selling winners too early and holding losers. The message reduced the mistake, and the effect was still there two weeks later. It wasn't clear after three months. Returns got slightly worse at two weeks. [Source](https://www.frontiersin.org/journals/behavioral-economics/articles/10.3389/frbhe.2024.1345875/xml)

So feedback can change behaviour for a while. I found no good evidence that practice like this makes people profitable.
