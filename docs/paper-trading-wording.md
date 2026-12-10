# Paper trading wording (for partner review)

The paper trading page was redesigned on 2026-12-10 into three tabs:
**Today** (default), **Start a trial** and **Reports**. Troubleshooting
material (hashes, raw codes, ledger check, comparison, market data quality and
criteria checks) moved behind collapsed "Details" / "Advanced" sections.
Nothing was removed and no behaviour changed.

Labels that were renamed (old → new):

| Where             | Old                                                                                | New                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Page notice       | Pretend money only · no real orders · results are not counted as an approved trial | Pretend money only — no real orders.                                                            |
| Page              | Start a new session / Hide the start steps                                         | "Start a trial" tab                                                                             |
| Page              | Saved session                                                                      | Trial (Reports tab)                                                                             |
| Page              | Session ‹state› (e.g. Session Running)                                             | Running, Paused, Getting ready, Not started, Stopping, Stopped, Failed                          |
| Data source badge | Synthetic fixture                                                                  | Test data                                                                                       |
| Data source badge | Real-feed paper                                                                    | Live prices                                                                                     |
| Trial list        | SYNTHETIC / SHADOW                                                                 | Test data / Comparison run                                                                      |
| Trial badge       | Shadow (for comparison only)                                                       | Comparison run                                                                                  |
| Trial badge       | Practice only                                                                      | (removed; page notice covers it)                                                                |
| Trial name        | Model 6 6A                                                                         | Model 6A (model number not repeated)                                                            |
| Trial badge       | (new)                                                                              | Stopped – position still open                                                                   |
| Alerts            | (one strip)                                                                        | Needs your attention                                                                            |
| Alerts            | Partner decisions: all answered (date)                                             | Your decisions: all answered (date)                                                             |
| Alerts            | Partner decisions still open: …                                                    | Waiting on your decision: …                                                                     |
| Setup             | Waiting on partner decision …                                                      | Waiting on your decision …                                                                      |
| Setup             | · shadow only / (shadow)                                                           | · comparison run only / (comparison run)                                                        |
| Setup             | Start paper session                                                                | Start trial                                                                                     |
| Setup             | Creates a saved session and starts it.                                             | Creates a saved trial and starts it.                                                            |
| Figures           | Outcome                                                                            | Status                                                                                          |
| Figures           | Profit or loss so far (after fees)                                                 | Total profit or loss (after fees); on Today: Total so far                                       |
| Figures           | (new)                                                                              | Today's profit or loss                                                                          |
| Figures           | Market feed                                                                        | Live prices                                                                                     |
| Feed status       | Receiving / Stale / Interrupted / Unknown scope / Clock invalid                    | Live / Delayed / Disconnected / Unknown / Clock problem                                         |
| Cards             | What the strategy is doing                                                         | Latest decision and schedule                                                                    |
| Cards             | Position and trades                                                                | Open position and trades                                                                        |
| Position          | No position.                                                                       | No open position.                                                                               |
| Position          | Pending ‹action› order (attempt n) — not traded yet                                | ‹Action› order waiting to fill (attempt n)                                                      |
| Position table    | Leg / Side / Lot / Trades                                                          | Option / Buy or sell / Lot size / Filled                                                        |
| Chart             | Spot candles                                                                       | ‹Index› price chart                                                                             |
| Chart             | Committed provider-completed bars (latest revision per bar, IST)                   | Completed price bars from the data provider (IST)                                               |
| Activity          | Timeline                                                                           | Activity                                                                                        |
| Activity filters  | Everything / Other events                                                          | All / System events                                                                             |
| Reports           | Money / Evaluation tabs                                                            | Profit and loss by period, plus a collapsed "Advanced" section                                  |
| Reports totals    | Realized net / Gross / Cash flow / Entry cash / Closed                             | Profit or loss (after fees) / Before fees / Cash in or out / Cash paid at entry / Closed trades |
| Reports table     | ISO week from / Net                                                                | Week starting / Profit or loss                                                                  |
| Advanced          | Compare sessions (main, shadow and hedge)                                          | Compare trials                                                                                  |
| Advanced          | Main sessions (shadows left out)                                                   | Main trials (comparison runs left out)                                                          |
| Advanced          | Role: Shadow / Primary                                                             | Comparison run / Main                                                                           |
| Advanced          | Open exposure (primary, held now)                                                  | Open position                                                                                   |
| Advanced          | Market data measurement                                                            | Market data quality                                                                             |
| Advanced          | Assessment against the numerical criteria                                          | Check against the success criteria                                                              |
| Advanced          | Assess n sessions                                                                  | Assess n trials                                                                                 |

Moved behind "Details for troubleshooting" (per trial): ledger check, data
source meaning, raw state/result codes, trial ID, revision, definition hash,
code/rules/adapter versions and hashes. Decision record numbers are now a
tooltip on the decision time.
