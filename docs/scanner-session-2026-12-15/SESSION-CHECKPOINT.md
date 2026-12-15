# Scanner session checkpoint — 2026-12-15

Budget stop: recorded agent usage 478 minus initial baseline 38 = 440 credits; 400 research + 50 saving reserve authorized. Usage may lag. Research stopped; no new tests or patch results claimed.

Vladimir approved unified Fib+ATR eligibility `closeAt + 2500ms <= p2OpenAt`, original artifact recovery and scoped same-XRP before/after regression. No broad backtest, parameter tuning or live deployment. Approval received after continuity review; implementation and recovery remain pending unless a later checkpoint explicitly records otherwise.

Next session: recover exact original base/D1/trace hashes below, implement the approved rule in research copy of PR2, boundary tests first, same XRP regression only with original artifacts; never silently substitute new rolling cache.



---

## Preserved document: xrp-continuity-2026-12-15.md

# XRP pilot continuity — same event verified in 240-record state

2026-12-15. Read-only follow-up requested after Vladimir correctly noted that XRP had already been checked. **Do not start a new pilot from zero or discard the prior result because the snapshot grew from 231 to 240.** No market replay, backtest, market fetch, source modification, tests or GitHub writes in this follow-up.

## Sources read

GitHub branch `docs/bank-replay-audit-2026-12-15`, immutable commit **69e1fa3e19edfbcc6eefa5cccdf9174af7122b9d**:
- `docs/xrp-causality-pilot-2026-12-15/README.md`
- `XRP-PILOT-RU.md` in that directory, blob `fc99fb83e53c6c21e7538ceb7c8eff6112ffda02`
- `HANDOFF-RU.md`, blob `5a6454304e5043e0c038f30154eb799a0ea2e0fc`
- `STATE-SUPPLEMENT-RU.md`, blob `2c5ad3bcac4921ed102d42b19f509199ac549bb1`
- `checks/state-result.json`, blob `07a72a039242ff7b550ea919bdbc44e6d5ab08dc`

These are preserved reports of previous work, not newly executed market/test results. Current state was independently read locally: **404,503 bytes**, SHA256 **fa35115bb0e4b7536df93639d916c4d276c90abd3dd6d66e0951ccef1389e262**, 240 results / 192 stage3. No raw state or outbox text copied into this note.

## Exact event is unchanged

Full key:

```json
["XRPUSDT","120","SHORT",3,"3:-1:1797134400000:1797177600000:1797213600000",1797213600000]
```

Current snapshot contains exactly **one** XRPUSDT120 SHORT stage3 and exactly one match for this identity. It remains the **unique earliest stage3 by observedAt** among all 192 stage3 rows, without a tie. Previous supplement had 184 stage3 in 231 results. The 9 added total rows do not change this fixed selection.

All **16 fields** of the old allowlisted `fixed` object in `checks/state-result.json` match the current row: symbol, timeframe, side, stage, structureId, full anchors (time/price/kind), detectedAt, observedAt, lastSeenAt, candleCloseAt, active, fibRatio, fibPrice, distancePct, fibAnchors. In particular:

| Point / field | Unchanged value |
|---|---|
| p0 | high 0.7951, 2026-12-13 04:00 UTC / 1797134400000 |
| p1 | low 0.7783, Dec13 16:00 UTC / 1797177600000 |
| p2 / pivot | high 0.7933, Dec14 02:00 UTC / 1797213600000 |
| detectedAt | Dec14 08:00 UTC / 1797235200000 |
| observedAt = lastSeenAt | Dec14 17:46:42.536 UTC / 1797270402536 |
| candleCloseAt | Dec14 16:00 UTC / 1797264000000 |
| active | false; not a trade outcome |
| legacy Fib | ratio0, price0.7951, distancePct0.22638661803547022 |
| legacy Fib anchors | 1797112800000 → 1797134400000 |

Current pivotTime/pivotPrice also agree with p2 and the full key. **This fixed XRP key has no outbox record in the current snapshot**: it is not one of the 136 marked-sent notifications. It is still useful for causal correctness and prior-work continuity; do not count it as a delivered-signal trading outcome. Legacy Fib from state is not the frozen internal pre-touch entry Fib used by v0.1.

## What already exists and can be reused

Previous authorized pilot used exact PR2 code **c0dc057402abc3cd4d0ff4b748a5b2da362815c4**, ZIP SHA256 **72a1f84ee3598aafa1dd386233facf1fe23b448e936b38ab5c581d1746e863d5**, and fixed this identity before acquiring prices. It reported:

- Raw XRP 2h structure reproduced, all three anchors matched the state and the downloaded bars.
- At Dec14 **10:00 / 12:00 / 14:00 UTC** frozen context was **OUTSIDE_PRETOUCH_ZONE**, with identical relevant frames on independently computed 2498/2499/2500-bar prefixes versus the full fixed window. This is a narrow prefix-invariance check, not a universal lookahead proof or rolling-live equivalence.
- Frozen ATR14 0.0076790501415743935; internal Fib .382 at0.7869252; zone half-width0.0006313; p2 distance0.0063748 ≈10.10 half-widths. S1/S2 armed/active false/false. Separate D1 HTF diagnostic SHORT HTF_OK did not override zone rejection.
- **No READY, fill, P&L or good/bad trade label.** No strategy advantage was demonstrated.
- Later read-only synthetic audit on the same PR2 ZIP characterized the boundary in both Fib and ATR; existing structure tests **7/7 PASS**. This follow-up did not rerun them.

Reuse the chosen identity/anchors, selection rule, exact code/hash, documented baseline trace/zone-rejection, prefix checks, and the already isolated boundary/test proposal. This follow-up confirms that the current state does not invalidate their event identity. It does not re-prove the former market calculations from raw bars.

## What remains unresolved

### 1. Availability contract — the actual continuation point

PR2 `research-structure.mjs` includes all bars with **closeAt <= p2.open** for both ATR and Fib. For this XRP, one Fib high confirms exactly **Dec14 02:00**, and ATR also runs through02:00. Original TЗ says both “not later than p2.open” and safety2500ms / already-known-before-touch. Those are not equivalent at the equality boundary.

Prior HANDOFF proposes, **approved by Vladimir on 2026-12-15 after this note; not implemented at budget stop**:

`eligible := closeAt + 2500ms <= p2OpenAt`

Use this same eligible prefix for Fib and ATR; select the latest eligible high/low pair (fallback or NO_PRETOUCH_FIB); require at least200 eligible bars. Keep confirmationCloseAt distinct from modelAvailableAt and actual receive time. Bar close is the next interval boundary, not provider last-trade millisecond. This would make the latest admissible 2h close for XRP **00:00**, not02:00. Older Fib/ATR/zone may change; the new outcome is unknown. An ATR-at02:00 / earlier-Fib alternative is a separate two-cutoff contract and must be explicit.

Approval scope already outlined: boundary tests 0/−2499/−2500/−2501ms; close normalization; eligible fallback/no-pair;199/200 warmup; TF/side cases; unsafe/p2/future-bar invariance; clock-offset and model-vs-receive distinctions; then same XRP before/after and the original10/12/14UTC prefix checks. No parameter tuning or replacement event.

### 2. Original market/trace artifact recovery, not automatic reacquisition

HANDOFF reports old local `xrp-pilot/` raw/normalized data and trace were not recoverable at that checkpoint. Required core material: `base-bars.json`, `daily-bars.json`, `coverage.json`, `artifact-hashes.json`, `trace.mjs` and its local dependencies; `causal-trace.json` desirable. For acquisition-chain verification additionally four saved `*-web.json` responses, normalize script and acquisition manifest.

Expected normalized SHA256:
- base **a40acc13eeda0290aed199196e309dbdec50699d01bf6e99928d799db38340d8**
- D1 **b3a309ea3c1e7dcaab496c12c17e0fd7612634d3df413460eed31aba18c51deb**

Original base was2500 bars **May20 06:00—Dec14 12:00UTC**. Current GitHub XRP2h cache is2500 bars **May21 02:00—Dec15 08:00UTC**, so it is a **different rolling window**, missing the first10 bars of the original pilot. No D1 file exists in candles.zip. Therefore the new cache is useful nearby history but does not silently restore the exact old trace, seeds or acquired D1. This follow-up did not search all retained historical local artifacts; recovery should be attempted before asking Vladimir to re-upload or fetching replacements. If originals truly unavailable, propose a separately labelled reconstruction and obtain scope approval, not overwrite the old result.

### 3. Runtime provenance remains unknown

Installed source/Node/config, historical tick, offset/RTT, receive-time, quotes/funding/fees/fills not established. Pilot used shipped defaults, fallback tick1e−8, offset0, fixed-window and200D1 seed assumptions. Moscow UTC+3 resolves display timezone, not clock skew. ObservedAt17:46 is late relative to modeled14:00 close under offset≈0; exact actual exchange-delay cannot be proved without offset. The later HANDOFF qualifies the pilot's earlier categorical late wording. active=false does not prove stop/cancellation, and no outbox here proves delivery.

## Corrected minimal next step

**Review/agree the boundary contract and recover the existing pilot artifacts/provenance; do not select or rerun a new pilot.** Current identity verification is complete, so do not request state again. First locate the retained exact `xrp-pilot` material and validate its expected hashes. Ask for only missing sanitized provenance if relevant, never raw config/secrets. After the now-received approval of Fib+ATR semantics/test scope and availability of source artifacts, make the narrowly approved change and repeat **the same XRP** only as a before/after boundary regression. No broad replay/P&L, no new markets, no default replacement downloads, and no GitHub writes without their own approval.

Related general inventory: [github-candles-inventory-2026-12-15.md](github-candles-inventory-2026-12-15.md). Its earlier proposed “one pilot” step is superseded by this continuity note: **continue the existing XRP pilot at boundary/provenance, rather than repeat completed work**.


---

## Preserved document: preliminary_inventory.md

# Предварительная проверка state.json

Источник: вложение `state.json` из чата, 404 503 байта. Проверка 2026-12-15, только локальный разбор JSON. Внешние API, торговля и GitHub не использовались. Все времена ниже — UTC.

Координатор сообщил о прежнем аудите GitHub со snapshot на 231 запись. В данном вложении **240 результатов, не 231**; сопоставление конкретных снимков/ревизий не выполнялось. Сообщенные прежние выводы и наличие архива свечей здесь не проверялись и не используются как доказательство. Если далее применяются эти материалы, сначала требуется подтвердить их соответствие данному state. Время в данном JSON — epoch ms / ISO Z; московское время при показе равно UTC+3.

## Состав
- Верхний уровень: `version=1`, `seen` (240 строк-ключей), `results` (240 объектов), `outbox` (138 объектов).
- `seen` точно совпадает с множеством ключей `results`. Все ключи уникальны внутри каждого массива. Все 138 outbox-ключей есть в results. 102 результата не имеют outbox-записи.
- 94 инструмента. SHORT 148, LONG 92. Стадия 3 — 192, стадия 5 — 48. Таймфреймы (значения файла): `15` — 155, `60` — 38, `120` — 21, `240` — 26; текст уведомлений указывает минуты.
- `active=true` — 40, false — 200. Это состояние записи, не доказательство прибыли, убытка или инвалидации.

## Доступные поля
`results`: side, stage, pivotTime, pivotPrice, structureId, anchors, invalidPrice, detectedAt, observedAt, fibRatio, fibPrice, distancePct, fibAnchors, fibLevels, key, symbol, timeframe, lastSeenAt, candleCloseAt, active. Все присутствуют во всех 240 записях, без null на этом уровне.

Опорные точки anchors содержат time/price/kind; их 3 либо 5 соответственно стадии. FibAnchors содержит startTime/endTime; fibLevels — по шесть уровней с ratio/price/startTime/endTime. Ценовые точки есть, но OHLCV-серий, цены входа/выхода, истории сделок, комиссий, проскальзывания, TP/SL-исполнений и исходов нет. `invalidPrice` нельзя считать исполненным стопом.

`outbox`: key, text, state, createdAt, nextTry, attempts, sentAt (последнее только у 136 записей). По содержимому это исходящие уведомления Bybit: инструмент, TF, направление, «Ранняя гипотеза 2? (стадия 3/5), НЕ подтверждённый вход», p2 с ценой/датой, Fib с отклонением, «Обнаружено», «Только закрытые свечи. Не торговая рекомендация». Это описание данных, а не установленная логика алгоритма. Утверждение о закрытых свечах без свечей/кода проверить нельзя.

## Отправка и время
- `state=sent` и sentAt: 136 записей, 136 уникальных ключей. Это подтверждение состояния отправки в файле, не независимое доказательство доставки/прочтения.
- Еще 2 записи `uncertain`, без sentAt: факт отправки не установлен. У всех 138 attempts=1, nextTry=createdAt. Уникальных текстов 138.
- Outbox createdAt: 2026-12-14 22:45:09.257 — 2026-12-15 11:15:20.597 (12 ч 30 мин).
- SentAt: 2026-12-14 22:45:18.834 — 2026-12-15 11:15:28.103. Задержка sentAt−createdAt для sent: медиана 14.52 с, диапазон 0.484–89.724 с.
- Results observedAt: 2026-12-14 17:46:42.536 — 2026-12-15 11:15:20.597; lastSeenAt до 11:30:21.850. PivotTime: 2026-12-07 00:00 — 2026-12-15 10:15. DetectedAt: 2026-12-11 20:00 — 2026-12-15 11:00.
- **Важное различие:** во всех 138 уведомлениях текстовое «Обнаружено» равно outbox.createdAt и results.observedAt, но ни в одном не равно results.detectedAt. Последнее у всех 240 записей лежит на сетке TF и раньше observedAt; точную семантику должен подтвердить код. Это может быть время свечи/расчетного события, его нельзя автоматически принимать за доступность сигнала.
- Для outbox консервативное время доступности пользователю — sentAt; для исследования генерации — createdAt/observedAt с оговоркой о семантике snapshot. PivotTime — время исторической опоры, **не** время известного сигнала. Медиана observedAt−pivotTime по results — 2 ч 52 мин 18 с; observedAt−detectedAt — 45 мин 16 с. Эти разности не являются доказанными задержками алгоритма.
- 98 из 102 результатов без outbox наблюдались до первой outbox-записи; еще 4 — после. Причину отсутствия уведомлений файл не объясняет.

## Дубли и ограничения
Точных дублей ключей нет. Ключ — JSON-массив [symbol,timeframe,side,stage,structureId,pivotTime], совпадает с полями results во всех строках. StructureId сам по себе не глобальный идентификатор: 223 уникальных, но комбинаций symbol+timeframe+structureId — 240.

По более грубой группе symbol+timeframe+side+pivotTime — 220 групп: 18 повторяющихся (16 по 2 записи, 2 по 3). В 14 группах сочетание стадий 3/5; есть также повторные структуры стадии 5. Поэтому нельзя приравнивать все 240 записей к независимым сигналам либо удалять все повторы pivot без правила.

Это один snapshot, не доказанно полный журнал. Нет времени начала сбора, конфигурации, версии/кода алгоритма, правил очистки массивов, истории изменения active, переходов стадий и причин пропуска outbox. Число 240 само по себе не доказывает лимит хранения. У результатов есть старые исторические точки при коротком окне наблюдения — исторический pivot не расширяет период реальной рассылки.

## Реалистичный план следующего этапа
1. Без дополнительных данных: описательная статистика результатов отдельно от рассылки; распределения по TF/side/stage/Fib/инструменту, активности и времени; надежность отправки; карта пересечений и связанных структур. Расчетные сигналы и реально разосланные не смешивать.
2. Уточнить у владельца: что нужно оценить (работу доставки, логику или результативность), код/настройки и семантику detectedAt/observedAt/active; политика хранения, фильтры уведомлений, что означает стадия 3/5 и идентичность структуры. Спросить о журнале отправок для двух uncertain, если это важно.
3. Только после отдельного согласования данных/внешнего доступа: получить OHLCV нужных инструментов и TF с периодом после фактической доступности уведомления. До расчета зафиксировать горизонт, цену исполнения, комиссии/проскальзывание, правила конфликтов и зависимых сигналов. Сначала event-study MFE/MAE и форвардных доходностей, затем (при явных правилах) модель сделок. До этого win rate/доходность из данного файла не вычисляются.
4. Для проверки стратегии нужны более длинный журнал и независимый будущий период; 136 отмеченных отправок за ~12.5 часов недостаточно для сильных выводов по множеству подгрупп.

Воспроизводимый скрипт: `inspect_state.py`; полная компактная статистика и схема: `state_inventory.json`. Сырые тексты сообщений и секреты в эти результаты не экспортируются (сводка содержит только шаблонные описания).


---

## Preserved document: github-candles-inventory-2026-12-15.md

# GitHub candles — read-only inventory, 2026-12-15

Scope: reconnaissance for a proposed scanner-signal study. No backtest, scanner execution, dependency installation, external market requests, proxy use or GitHub writes. Source: GitHub connection `conn_j4x8rbn4s70ekyytjky4`. Repository accessible, public: https://github.com/Vladimir7193/- . No root README. Downloaded the single candles ZIP because GitHub exposes the archive, not its internal JSON paths; examined it locally without extracting all files.

## Immutable sources

- `main`: **49ac31b76639a6cd51d5a20590e404d1632cd7ca** (recursive tree complete, 22 entries including directories).
- `candles.zip`: **20,845,057 bytes**, Git blob **f74f90cd18639b5e125c1925f0063c833a435419**, SHA256 **8df141e1dc42a7128af585814eda92078cd8e5d775fbcf4ff2a971340d8d4304**.
- Original `Bybit-2q-Fib-Scanner-Windows.zip`: **48,517 bytes**, blob **cf1aa922f2167a8044efef2fe30cf657f830636b**. Downloaded for static inspection, not executed. Also present: v1.1.0 ZIP 57,330 bytes and LIVE-2.0 ZIP 58,507 bytes; these are distinct versions, not interchangeable baselines.
- Other branches: `checkpoint/entry-v0.1-2026-12-15-continued` **c0dc057402abc3cd4d0ff4b748a5b2da362815c4**; `docs/bank-replay-audit-2026-12-15` **69e1fa3e19edfbcc6eefa5cccdf9174af7122b9d**; `docs/confirmed-entry-quality-2026-12-15` **0f4f849385cc132079b819efb5003a817f203c08**. The latter was listed, not inspected.

## Archive schema and structural checks

453 ZIP entries: one directory and **452 JSON files**, **113 symbols × 4 timeframes**. Uncompressed **102,562,323 bytes**, individual JSON **3,085–272,049 bytes**. **1,063,074 bars** total.

Path: `candles/{SYMBOL}_{15|60|120|240}.json`. Each JSON is an ascending array of numeric objects:

```json
{"time":1779328800000,"open":0.14574,"high":0.14663,"low":0.14494,"close":0.14565,"volume":786764}
```

`time` is Unix milliseconds. Static source `server.mjs:145–158` maps Bybit kline start time to this field; **bar opening time**, not closing/observed/received time. Treat epoch as UTC; no string/local-time conversion required. The cache carries no explicit source, quote, funding, close-confirmation, received-at or instrument-metadata fields. Source normally filters bars using `open + TF <= exchangeServerTime - 2500ms`, but the ZIP itself does not prove actual runtime or publication timestamps.

All 452 files parsed. Exactly expected keys; finite numbers; positive OHLC and consistent high/low bounds; nonnegative volume; aligned timestamps. **Zero duplicate timestamps, nonincreasing timestamps, internal missing slots, or nonstandard time steps**. These are structural checks only: not verification against exchange originals, cross-timeframe aggregation, actual listing status or tradability.

| TF | Files | Bars | Files with 2500 bars | Earliest first open (UTC) | Latest last open (UTC) |
|---|---:|---:|---:|---|---|
| 15m | 113 | 280,520 | 112 | 2026-11-18 19:15 | 2026-12-15 11:00 |
| 1h | 113 | 280,130 | 112 | 2026-09-01 16:00 | 2026-12-15 10:00 |
| 2h | 113 | 273,001 | 96 | 2026-05-20 12:00 | 2026-12-15 08:00 |
| 4h | 113 | 229,423 | 67 | 2025-10-24 04:00 | 2026-12-15 04:00 |

These are extrema across streams, NOT common coverage. Latest first-open is Dec 9 on each TF. STRNUSDT is especially short: 520/130/65/32 bars for 15m/1h/2h/4h. Other shorter 2h/4h histories exist. At the latest per-TF end, there are 100/100/102/102 files respectively; remaining streams end earlier (as early as Dec 14 20:00/19:00/18:00/16:00 UTC). Do not infer why a stream is stale from candles alone.

BTCUSDT, ETHUSDT, BANKUSDT, XRPUSDT each have 2500 bars on all four TFs. Their starts: 15m Nov 19 10:15; 1h Sep 2 07:00; 2h May 21 02:00; 4h Oct 24 2025 16:00 UTC. Ends as the table's latest end. Full symbol list and every per-file start/end/count/size/check result: `github-candle-coverage-2026-12-15.json` alongside this file. Assets include crypto, equity/ETF-themed and metals symbols: do not assume identical sessions/liquidity/contract economics.

## Code, docs and rules

Original ZIP includes `README.md`, `ALGORITHM.md`, `engine.mjs`, `server.mjs`, engine/server tests, launcher and UI. README/source statically confirm top-100 Bybit linear USDT perpetual universe refreshed hourly, 2500-bar caches, TFs 15/60/120/240, closed-bar safety2500ms. Source cache writing matches the archive schema. Archive has 113 symbols, so it is NOT proof of a fixed historical top100 universe.

`docs/trading-scanner/confirmed-upload-analysis-2026-12-15.md` (main, 22,767 bytes) records original 1.0.0 as the installed baseline. It describes stage3/stage5 early labels (not executable entries), pivots 4/3, Fib pivots10/10, dynamic Fib proximity default0.3%, internal S1/S2 virtual-trade suppression, and missing full event log. README independently confirms these are early hypotheses, not entry orders; p2 is only available after 3 right bars. Actual-run config/tick size is not supplied by candles.

`docs/trading-scanner/entry-research-spec-2026-12-15.md` (main, 38,005 bytes) and `checkpoints/...wip/implementation-plan...md` exist. Do not confuse their proposed/fixed research entry/SL/TP/timeout rules with original early labels or proof of profitability. Main carries old WIP checkpoint; **newer engineering source** is c0dc057… with stage1 package `checkpoints/entry-v0.1-2026-12-15-stage1/scanner-v0.1-stage1-tests.zip` (105,846 bytes) and REPORT/CONTINUE/manifests. That newer code was inventoried, not downloaded or reverified in this reconnaissance.

Important prior-work evidence on docs/bank-replay-audit branch (historical document claims, not newly re-run facts):
- `docs/bank-replay-audit-2026-12-15/README.md` says good/bad based on fixed SL/TP/8TF net P&L, primary delta mean net R versus baseline; costs/R contract unresolved. Stage3 for entries, stage5 diagnostics.
- `docs/xrp-causality-pilot-2026-12-15/README.md` says user confirmed Moscow UTC+3 for export display; 231-record state supplement; earlier fixed XRP2h SHORT pilot found OUTSIDE_PRETOUCH_ZONE, **no READY/fill/P&L**.
- Same README/HANDOFF link identifies unresolved causal boundary: nominal Fib/ATR availability at p2.open versus strict pre-open+safety2500ms, installed runtime/tick/offset unknown. Prior pilot archive not recoverable in that checkpoint. Do not silently change boundary or reclassify this as a trade failure.

## What is feasible / limits

Feasible without fresh market data: join supplied state identities/times to exact cache coverage; derive causal closed-bar OHLC features, as-of HTF, age/distance/forward price excursions; identify right-censored events; reproduce selected original early-label mechanics if approved and exact baseline/config agreed. Common-period and warmup coverage must be checked event by event, not inferred from the large total bar count. 1.06M bars are NOT 1.06M independent signal observations.

Not established by these files: executable historical entry quotes/spread, fills/latency, funding, fees, historical tick/lot sizes, order book/depth, historical top100 membership/delisting coverage, receipt/confirmation clocks. No D1 file; UTC D1 can be *derived* from complete 4h bars only after explicit aggregation/completeness/availability contract, not called a recovered exchange D1 feed. Many recent events have little/no future horizon. OHLC cannot resolve ordering when SL and TP touch the same bar; use conservative assumptions and label model results, not actual trades. A rolling 2500-bar cache is not the original event-time cache or a durable alert history: original warmup/restart/suppression may not be uniquely reconstructable.

## Proposed next plan for explicit approval

**Continuity correction after Vladimir's reminder:** an XRP causal pilot already exists. Exact fixed identity and all16 allowlisted fields were verified unchanged in the new240-record state; the event remains the unique earliest stage3. Do not repeat it from zero. Read [XRP continuity and precise next step](xrp-continuity-2026-12-15.md); that note supersedes the generic new-pilot suggestion below. The next gate is the unresolved Fib+ATR safety boundary and recovery of original trace/provenance, not another event selection.

### New state snapshot coverage (coordinator-requested quick range join)

Joined actual supplied state (240 results, **not** prior docs' 231) to this archive, using 136 outbox records marked `sent` with `sentAt`. All **136/136 symbol/TF streams exist**, and all pivot, wave-anchor and Fib-anchor opening timestamps lie inside their stream's continuous range. This does not prove adequate preceding warmup or correct causal construction.

For a conservative modeled execution at the **first TF boundary >= sentAt**, require complete subsequent bars through `lastOpen + TF`. Available full horizons:

| TF | Sent records | >=1 full bar | >=4 full bars | >=8 full bars |
|---|---:|---:|---:|---:|
| 15m | 107 | 102 | 97 | 87 |
| 1h | 16 | 10 | 4 | 2 |
| 2h | 6 | 3 | 1 | 0 |
| 4h | 7 | 6 | 0 | 0 |
| Total | 136 | **121** | **102** | **89** |

Thus **47/136 lack an 8-TF full-bar horizon**, including all 2h/4h notifications; these are not losses or failures. Nine sends are later than the stream's last close. Separately, 9 state `candleCloseAt` bars are outside the archive range; that snapshot field has not been proven to represent the initial decision bar, so it is not used as execution time. These are range joins only, no return/price-outcome computation. Machine summary: `sent-candle-coverage-2026-12-15.json`. This quick check excludes the two uncertain and the non-outbox results by design.

1. Lock archive/state/code hashes; merge sibling state inventory with this per-stream coverage. Report eligible stage3, stage5 diagnostic, missing warmup, stale/censored separately. No returns selection.
2. Fix baseline and question: logged-signal quality versus full scanner replay, early label versus v0.1 confirmed entry. Verify actual-run config or clearly isolate research assumptions. Review already-identified safety/Fib/ATR boundary before code changes or broad replay.
3. Approve outcome/execution contract: decision time not p2; entry next available bar only as a model (or mark quote-dependent READY unavailable), deterministic SL/TP/8TF and intrabar ties; hypothetical cost grid if actual costs absent; exact R denominator and zero/NO_DATA/MISSED/censored categories.
4. One preselected stage3 causal correctness pilot using existing code/checkpoint, fixed UTC joins and prefixes. Check against stored anchors, Fib/ATR availability, warmup/restart effects and optional derived D1. No searching for a profitable replacement event.
5. Only after correctness and explicit scope approval: deterministic offline whole-log study on eligible subset; stage3/stage5 and TF/side/asset-separated, sample/dependency uncertainty, conservative cost stress, no parameter search. Historical cache cannot support confident strategy profitability or live-execution claims; decide separately if additional data is justified.

Reproducible structural auditor: `audit_candles_zip.py` (standard-library only; accepts local ZIP path; no extraction, network or scanner imports). Detailed output: `github-candle-coverage-2026-12-15.json`. Raw download retained only in worker work directory `/tasklet/threads/a_wdwth9bkz7hgdthnks8x/work/candles.zip`; source ZIP alongside it. No user state/private data copied here and no secrets encountered or persisted.
