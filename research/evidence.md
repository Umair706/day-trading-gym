# Trader stories and evidence

Checked on 27 December 2026.

**Reddit:** I couldn't open it from my research tools, so nothing here comes from Reddit. I used trading forums, interviews, newsletters and news reports instead.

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

**Decision:** Trading Gym gives no signals.

## How many day traders make money?

- **Brazil:** 97% of the 1,551 people who day traded for more than 300 days lost money. [Summary](https://quantpedia.com/retail-day-trading-is-an-uphill-battle/)
- **Taiwan:** about 13 to 15% made a profit after fees in a typical year, and under 1% did so reliably. [Paper](https://faculty.haas.berkeley.edu/odean/papers/day%20traders/Day%20Trading%20Skill%20110523.pdf)
- **Topstep:** 16.8% of its 2025 evaluations were passed, and 33.3% of funded traders received a payout. [Summary of firm figures](https://thepropjournalist.com/analysis/prop-firm-pass-rates/)

## Do the popular strategies work?

- **Opening range breakout:** an independent test on five indexes from 2015 to 2026 matched the original paper before costs. After costs, no market was clearly different from zero. [Source](https://kruegeralgorithms.com/en/research/opening-range-breakout-paper-replication)
- **Intraday momentum on SPY:** one replication matched the original paper, then found an 8.1% loss from September 2025 to August 2026. [Source](https://testedalpha.com/en/research/ssrn-4824172-spy-noise-area-intraday-momentum)
- **Our own test:** the lesson 2 rule on 261 Bitcoin days, December 2025 to November 2026, averaged +0.072R before costs and -0.063R after. It isn't clearly different from zero. Run `gym.py evidence` to repeat it on your own download.

## Does practice with feedback help?

One online experiment with 132 people gave half of them feedback on a common mistake: selling winners too early and holding losers. The feedback reduced the mistake, and the effect was still there two weeks later. It wasn't clear after three months, and returns didn't improve. [Source](https://www.frontiersin.org/journals/behavioral-economics/articles/10.3389/frbhe.2024.1345875/xml)

So feedback can change behaviour for a while, and it needs repeating. That's why the course is built on repeated drills. It isn't evidence that practice makes people profitable.
