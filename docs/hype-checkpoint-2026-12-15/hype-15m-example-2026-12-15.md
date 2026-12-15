# HYPE 15m: user-reported alert and later screenshot

Source: Vladimir via coordinating thread `a_282w2pv91ezgmv4dpe46`, event `evt_dgc676n4mxdpgjyj2qak`, 2026-12-15. Read-only analysis by `a_tz51t27brk7bgj2rdfsm`; no code/GitHub writes, tests or scanner runs.

## User report (not independently reproduced)

«Вот сейчас так. Я жду откат. А сигнал на вход был» followed by:

> Bybit · HYPEUSDT · 15m · SHORT
> Ранняя гипотеза 2? (стадия 3), НЕ подтверждённый вход
> p2: 61.4 · 2026-12-15T02:45:00.000Z
> Fib 0: 61.4 · отклонение 0.000%
> Обнаружено: 2026-12-15T05:30:05.443Z
> Только закрытые свечи. Не торговая рекомендация.

Elapsed p2 timestamp to reported detection: 2h45m5.443s = 11 × 15m + 5.443s. This is not all explained by three right bars. `pivotTime` is bar open; in the documented baseline, right=3 first becomes available at close of third later bar (nominally 03:45 UTC for this 02:45 bar), assuming the pivot qualifies then. Actual structure/full-match/processing/delivery timestamps cannot be recovered from this alert alone. Do not assert a particular cause for the later timestamp.

## Image observations (separate evidence)

Viewed `/tasklet/chats/chat_0p3vry9d1s2v3406n0pa/attachments/image.png`. TradingView header HYPEUSDT.F, 15m, indicative data. Current right-side quoted label approximately 62.167; recent visible rebound from a lower region. Display contains a horizontal label around 61.400 (BSL BREAK), multiple zones, sloping lines and projected paths. Screenshot alone does not identify scanner p0/p1/p2, time they became available, or a user's position. Cursor's displayed future date/time is not capture time or proof of signal timing. TradingView instrument/feed equivalence to reported Bybit alert is not established by appearance.

## Meaning and boundaries

- This example uses parent 15m, not the earlier proposed 5m parent. Do not silently keep 5m→1m as the chosen setup.
- Text itself says early stage3 hypothesis, NOT confirmed entry. SHORT denotes structural direction, not a filled short or a current instruction. No trade is inferred.
- Read repository `docs/trading-scanner/confirmed-upload-analysis-2026-12-15.md` at `5d80ffaadbfbef263b83fea95704479870dd756f` for baseline explanation. It reports stage3 p0/p1/p2 geometry, delayed confirmed pivots, dynamic Fib and suppression by virtual S1/S2. Original engine/installed runtime not re-read/verified in this follow-up.
- Baseline compares historical p2 to current confirmed Fib, not executable current price. Fib ratio 0 is an endpoint accepted by baseline; exact 0.000% coincidence does not prove pre-touch Fib, independent confluence, a fresh reaction or profitability. Existing proposed entry-research v0.1 explicitly excludes endpoints 0/1; do not retroactively claim this alert passed it.
- Potential sources of age include pivot confirmation, later structure/Fib eligibility, suppression, polling or observed/delivery semantics; this example does not establish which occurred. Need installed-version identity plus candles and event logs for attribution, if authorized later.
- Single best clarification to user: whether the desired next entry remains SHORT under this 15m scenario after a new lower-TF confirmation, or whether the awaited pullback is for a LONG. Do not infer the intended side from «жду откат».

No implementation approved. No entry recommendation or price target derived.

## Superseding clarification

Vladimir first said «Точка 2? из сканера», then immediately corrected it to «из индикатора» (coordinator events `evt_f5pv2yagzvm2kepk7e2c` and `evt_sjxsnxt97hbh26bswtcx`). Indicator point 2? is the target, NOT automatically scanner stage3 or Elliott wave 2. Need exact indicator/source/version/settings and correspondence of chart point to scanner alert. Above explanation of scanner alert remains descriptive only. The recursively read repo tree has no standalone original Pine attachments; HYPE sources report explicitly says they were not included in this checkpoint. Do not begin spec until approval.
