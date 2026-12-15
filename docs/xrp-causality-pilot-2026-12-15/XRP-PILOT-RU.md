# XRP 2h: ограниченный causal correctness pilot

15.12.2026. Выполнено по разрешению Владимира. Не backtest/оценка доходности. Никаких сделок, quotes/fills, последующих исходов или внешних записей. Продолжает STATE-AUDIT-RU.md; timezone уже подтверждён Москва UTC+3, identity XRP заморожена до загрузки цен.

## Результат

В реконструкции с defaults PR2 **выбранная структура XRPUSDT 2h SHORT воспроизвелась**, все три опоры совпали с state.json. На всех разрешённых closes 14.12.2026 **10:00/12:00/14:00UTC** frozen context отклонён: **`OUTSIDE_PRETOUCH_ZONE`**. Контекст не переводился в READY; fill и P&L не рассчитывались. Не называть этот отказ «плохой сделкой» или доказательством улучшения стратегии.

Независимо остаётся установленная state-проверкой поздняя server observation17:46:42.536UTC, за пределами decision window. Исторический рынок мог дать вычислительный кандидат раньше, но сохранённое серверное наблюдение не доказывает своевременную доставку/исполнение.

## Метод / данные

- Источник кода: PR2 `c0dc057402abc3cd4d0ff4b748a5b2da362815c4`, ZIP SHA256 `72a1f84ee3598aafa1dd386233facf1fe23b448e936b38ab5c581d1746e863d5`.
- Выбор неизменён: самый ранний observedAt среди180 stage3; symbol/TF/structureId — tie-break. XRP `3:-1:1797134400000:1797177600000:1797213600000`. Не отбирался по возвратам, статусу или прохождению правил.
- Bybit public V5 kline, linear/XRPUSDT: ровно3 страницы2h (1000+1000+500), одна страницаD1(200). Direct HTTP403; один альтернативный web-fetch тех же4 URL дал retCode0. Proxy не использовался/не извлекался. Новых рынков/источников/параметров не искали.
- Base:2500 непрерывных2h баров, открытия20.05.2026 06:00UTC—14.12 12:00UTC; последний close14:00UTC. D1:200 непрерывных баров28.05—13.12, последний close14.12 00:00UTC. Проверены exact count/bounds, UTC alignment, OHLC consistency, отсутствие gaps/duplicates между base pages.
- Ни одного base bar с закрытием позже14:00UTC не запрашивали; D1 текущего14декабря не использовался. Поле API response time относится к retrieval, не к historic availability. Web-fetch JSON — сохранённая provider response representation, не подписанный exchange archive.
- Нормализованные hashes: base `a40acc13eeda0290aed199196e309dbdec50699d01bf6e99928d799db38340d8`; D1 `b3a309ea3c1e7dcaab496c12c17e0fd7612634d3df413460eed31aba18c51deb`. URL, границы,wrapper hashes — `xrp-pilot/coverage.json`.

Исполнялись только pure modules `buildResearchTimeline`, `evaluateHtf`, `structuralLevels`; production server/market adapters, package install и полный test suite не запускались. Для трёх closes отдельно пересчитаны2498/2499/2500-bar префиксы, затем сравнены соответствующие frames с одним timeline до14:00UTC: все три строго JSON-equal. Это узкая prefix-invariance проверка на приобретённом контексте, не универсальное доказательство отсутствия lookahead.

## Причинный trace

Опоры: p0 high0.7951/13.12 04:00UTC; p1 low0.7783/13.12 16:00; p2 high0.7933/14.12 02:00. Все цены/времена совпали с highs/lows соответствующих downloaded bars. Third-right bar close=t0=14.12 10:00UTC, а detectedAt08:00 — **открытие** этого бара.

| Параметр | Результат, одинаковый на10/12/14UTC |
|---|---|
| Выбранная raw identity | Совпала со state |
| Legacy S1/S2 armed/active | false/false |
| Frozen ATR14 A |0.0076790501415743935|
| Ближайший внутренний Fib |.382, L=0.7869252|
| Zone half-width w |0.0006313000000000013|
| Расстояние p2 до L |0.0063748 ≈10.10w|
| Context |OUTSIDE_PRETOUCH_ZONE|
| Prefix invariant |true для всех3closes|
| Отдельная HTF диагностика |SHORT HTF_OK; D1close0.7853<EMA50≈0.981446; предыдущаяEMA≈0.989452|

HTF pass — только диагностический результат, не обход отказа context. Не проверялись quotes/netRR/funding/fill; отсутствие этих данных не заменялось нулями или synthetic quotes. Legacy Fib0 из state не является внутренним pre-touch entry уровнем.

## Важная boundary-оговорка

Код `freezeContext` использует bars.close≤p2.open. В этом событии `atrThrough=preTouchCutoff=14.12 02:00UTC`; high Fib pivot подтверждён **ровно02:00**, low подтверждён13.12 20:00. Значит «до p2» в реализации включает равенство границе. При строгом требовании availability **до открытия p2** и safety2.5s, high ещё не был safety-eligible перед p2.open. Это не обнаруженный вход с lookahead (входа нет), но **открытое расхождение формулировки/availability contract**: нельзя объявлять весь pre-touch contract проверенным. Не исправляли логику и не делали чувствительность порогов. Будущее изменение cutoff или его трактовки требует отдельного решения/tests; текущий отказ зоны не превращать в trade результат.

## Явные scenario assumptions / ограничения

- Installed runtime/config отсутствуют. Использованы shipped defaults, не утверждение точного исходного run.
- Tick=1e−8 — **shipped fallback scenario**, не подтверждённый historical XRP tick. Структурная zone-отбраковка здесь не использует tick; гипотетические SL/TP из trace не выдавать за executable уровни.
- Clock offset=0; закрытый OHLC условно доступен close+2500ms. Historic receive times/offset неизвестны, поэтому своевременность фактического feed не доказана.
- Fixed2500-bar окно до14:00; первые два префикса2498/2499, не independently rolling2500 как live runtime. Seeds/усечение/runtime exact equivalence не доказаны; совпадение anchors не устраняет это ограничение.
- D1 seed — ровно200баров; future D1 исключены. Исторические metadata/universe/funding/quotes/impact/fee tier отсутствуют. Actual fills/netP&L/good-bad labels неизвестны.

## Воспроизводимость и checkpoint

Локальные артефакты: `xrp-pilot/acquisition-manifest.json` (direct403), `*-web.json` (4ответа), `base-bars.json`, `daily-bars.json`, `coverage.json`, `causal-trace.json`, `artifact-hashes.json`; scripts `acquire.py`, `web-acquire.ts`, `normalize.py`, `trace.mjs`. Raw state/outbox туда не копировались.

Повторить pure trace из сохранённых данных: извлечь проверенный `sources/stage1.zip` во временную папку; `node xrp-pilot/trace.mjs <extracted>/Bybit-2q-Fib-Scanner`. Сеть/deps для trace не нужны. Normalize работает с сохранёнными web wrappers. Scripts acquisition **не запускать повторно без необходимости**.

На этом разрешённый pilot остановлен. Следующее решение — review отказа и boundary-contract/runtime provenance; не расширение на другие события, optimization или P&L. До новых действий — сохранить docs-only checkpoint после preview/approval; рыночные данные и scripts сохраняются локально с hashes, не включаются автоматически в GitHub.
