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

- **Opening range breakout:** an independent test covering 2015 to 2026 matched a 2023 paper on the Nasdaq before costs. Results on the other four indexes were lower. After costs, no market was clearly different from zero. That rule enters earlier than the lesson 2 rule, so it's related but not the same. [Source](https://kruegeralgorithms.com/en/research/opening-range-breakout-paper-replication)
- **Intraday momentum on SPY:** one replication matched the original paper, then found an 8.1% loss from September 2025 to August 2026. [Source](https://testedalpha.com/en/research/ssrn-4824172-spy-noise-area-intraday-momentum)
- **Our own test:** the lesson 2 rule on 261 Bitcoin weekdays, December 2025 to November 2026 (259 trades):

| Costs | Average per trade | Likely range |
|---|---|---|
| None | +0.072R | −0.072R to +0.216R |
| 0.05% each way | −0.063R | −0.206R to +0.081R |
| 0.10% each way | −0.198R | −0.341R to −0.054R |

At the lower cost it isn't clearly different from zero. At the higher cost it's a loss. Lesson 2 repeats this test on your own download.

## Do the plan checks predict winning trades?

No. I tried about 31,000 random plans on the same 261 days:

| Plans | Before costs | After costs at 0.05% each way |
|---|---|---|
| Passed every check | −0.03R (−0.08 to +0.03) | −0.15R (−0.20 to −0.10) |
| Failed at least one | −0.02R (−0.04 to +0.00) | −0.24R (−0.27 to −0.21) |

Before costs there's no visible difference. After costs, plans that passed lost less, mostly because they avoid very close stops. The checks train tidy planning. They aren't an edge. The exact numbers depend on how the random plans are made, so [run or change the test yourself](plan_checks_test.py).

## Does practice with feedback help?

One online experiment with 132 people showed half of them a message, made to look personal, about a common mistake: selling winners too early and holding losers. The message reduced the mistake, and the effect was still there two weeks later. It wasn't clear after three months. Returns got slightly worse at two weeks. [Source](https://www.frontiersin.org/journals/behavioral-economics/articles/10.3389/frbhe.2024.1345875/xml)

So feedback can change behaviour for a while. I found no good evidence that practice like this makes people profitable.
