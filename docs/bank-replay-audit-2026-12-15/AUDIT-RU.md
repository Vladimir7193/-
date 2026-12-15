# Аудит экспорта и репозитория — 15.12.2026

Статус: аудит репозитория, ограниченные публичные data probes и контракт следующего correctness pilot. Не backtest, не доходность и не разрешение большого replay. Подготовлено как docs-only checkpoint; статус публикации определяется PR. GitHub прочитан через авторизованный API; малые публичные HTTP-пробы — через web capability, без browser/прокси. Сканер/сервер/тесты/рыночный replay не запускались.

## 1. Проверенные исходники

- Repo публичный `Vladimir7193/-`, default main. Проверенный commit `f5aa8229ed73793ee09a42b6b6fdb6c51e3b2d8f`.
- Baseline по сохранённому пользовательскому handoff — `Bybit-2q-Fib-Scanner-Windows.zip`, package 1.0.0, не LIVE2.0. Скачанный ZIP: 48 517 bytes, SHA256 `68b9c8e82fda1f303a771f4ebd1635e8bd0e61db93520259c550d068f7476323`; совпадает с записанным ранее hash. Прочитаны engine/server/UI baseline.
- На main есть старый незавершённый checkpoint `checkpoints/entry-v0.1-2026-12-15-wip/`; не считать его актуальной реализацией при наличии PR2.
- Draft PR2 head `c0dc057402abc3cd4d0ff4b748a5b2da362815c4`, branch `checkpoint/entry-v0.1-2026-12-15-continued`. Прочитаны continued REPORT и stage1 REPORT/CONTINUE; скачан и статически просмотрен stage1 ZIP, включая PROFILE, pricing, paper replay/report. В ZIP 35 файлов, есть synthetic fixture `research-fixtures/e2e-bars.json`, но нет рыночного архива для оценки качества.
- PR2 stage1 REPORT сообщает 278/278 synthetic/offline PASS (272 pure+6 mock), из них 168 новых cases. **Здесь эти тесты не перезапускались.** Это инженерное свидетельство автора отчёта, не рыночная прибыльность, не полная A–D acceptance.
- Draft PR1 содержит отдельный прежний event-study package; по его описанию 176 строк metrics — не торговый ledger, 14–15 декабря уже development, не OOS. Эти метрики не перепроверялись и не объединялись с новым экспортом.

Пути GitHub для сверки:
- `docs/trading-scanner/confirmed-upload-analysis-2026-12-15.md`
- `docs/trading-scanner/entry-research-spec-2026-12-15.md`
- `docs/trading-scanner/session-handoff-2026-12-15.md`
- `checkpoints/entry-v0.1-2026-12-15-wip/implementation-plan-v0.1-2026-12-15.md`
- На head PR2: `checkpoints/entry-v0.1-2026-12-15-stage1/REPORT-RU.md`, `CONTINUE-NEXT-SESSION-RU.md`, `scanner-v0.1-stage1-tests.zip`.

## 2. Что действительно в BANKUSDT.txt

35 498 bytes; SHA256 `97f5cf739e99a2ce55a20e874b8dd034b4e05ed1deaa9e318fd5e63e8b451027`.

| Состав | Количество |
|---|---:|
| Строки таблицы / инструменты | 226 / 94 |
| TF 15m / 1h / 2h / 4h | 145 / 34 / 21 / 26 |
| Stage3 / stage5 | 180 / 46 |
| LONG / SHORT | 87 / 139 |
| Актуально / Архив | 38 / 188 |

Метки p2: 07.12.2026 03:00 — 15.12.2026 11:15. Показанные времена первого серверного наблюдения: 14.12.2026 20:46:42 — 15.12.2026 13:00:59. Это не длительность доступного полного price-history и не диапазон независимых сделок.

Формат — скопированная UI-таблица, по 9 строк на запись: symbol, TF/stage, side/pivotPrice, pivotTime, ratio, Fib-price, distance/observedAt, relative-age, active/archive. В baseline UI дата форматируется timezone браузера без явного UTC. Поэтому timestamps экспорта сохранены naive; timezone не угадывается. Подпись relative-age в UI относится к `detectedAt`, а видимая дата — к `observedAt`: их нельзя механически вычитать как одну временную шкалу события.

BANK: обе записи LONG/15m/stage5/p2=0.00971 в 04:30, Fib1=0.00971, distance=0%; observed 09:30:23 (архив) и 12:30:21 (актуально). Это две строки с одинаковыми видимыми признаками p2, **не доказательство двух независимых входов**. Для stage5 структура identity включает и другие anchors, которых в тексте нет.

Всего 221 условный ключ `[symbol,TF,stage,side,pivotTime]`; 4 повторяющиеся группы (BANK, TAIKO, SPCX, LTC), 5 дополнительных строк. Это лишь признак возможных зависимостей, **не корректная дедупликация настоящего structureId**. `Актуально` не означает открытую/прибыльную позицию; `Архив` не означает убыток. Distance — расстояние p2 до Fib, не доходность.

Отсутствуют OHLCV-путь, p0/p1 и полный structureId, точные event timestamps/delivery/fills, SL/TP, bid/ask, funding, исторический universe/config. Экспорт сам по себе не позволяет вычислить win rate, MFE/MAE или net P&L.

## 3. Подтверждённая логика baseline

- linear USDT perpetual Bybit; top100 текущего turnover, обновляемый каждый час; TF 15/60/120/240, окно 2500 закрытых свечей, safety 2.5s. Это defaults поставки; текущий runtime config не предоставлен.
- Wave pivots 4 left/3 right, ATR14 Wilder, swing 0.6ATR; stage5 приоритетнее stage3. p2 становится известен только после 3 правых закрытых баров. В stage5 метка всё равно относится к третьей опоре, не последней.
- Независимые Fib-pivots 10/10; уровни 0/.382/.5/.618/.786/1; текущая динамическая сетка сравнивается с историческим p2, default tolerance 0.3%. Нельзя назвать это касанием заранее известного Fib.
- Внутренние S1/S2 armed/active подавляют early; их нельзя незаметно выключить при сравнении. Их виртуальные TP/BE/minRR — не новый ENTRY_READY и не реальные сделки.
- `pivotTime`, `detectedAt` структуры до Fib, первое full-match/серверное observation и исполнимый fill — разные моменты. Вход по цене старого p2 был бы hindsight.
- Сервер хранит усечённые результаты до 3000, startup/manual подавляют доставку, engine возвращает только последний бар. Экспорт UI не равен полному потоку всех исторических кандидатов.

## 4. Реестр решений: не смешивать пользовательское и предложенное

Первичные сообщения прежних сессий не находятся в самом repo; ниже явно указан уровень основания. Сохранённые handoff — свидетельства прежних решений, не новое разрешение этой сессии.

**Зафиксировано в предыдущем handoff как решение Владимира:** baseline v1.0.0; нужен конкретный вход; stage3-only, stage5-diagnostics. В WIP CONTINUE также записан допуск автономных A–C и memory-only D на synthetic/offline, без deps/live/proxy/Telegram/trades. Последующий stage1 CONTINUE ограничивает свой этап test-only и требует нового scope для изменения логики. Это не blanket-авторизация рыночного replay сейчас.

**Фактически определено и реализовано как fixed research hypothesis v0.1, не реальный тариф/торговые настройки:**

| Блок | Точное правило |
|---|---|
| ATR | A=ATR14 Wilder до открытия p2, frozen, ≥200 prior base bars |
| LONG SL/TP | S=p2.low−0.10A; T=p1.high−0.10A; оба вниз по tick |
| SHORT SL/TP | S=p2.high+0.10A; T=p1.low+0.10A; оба вверх по tick |
| Сопровождение | Один полный TP/SL; без BE/partials/trailing; уровни executable bid LONG/ask SHORT; gap fill не гарантирован по S |
| Горизонт | maxExitAt=decisionBarCloseAt+8TF: 2h/8h/16h/32h для 15m/1h/2h/4h; задержанный реальный выход может быть позже |
| Вход | Market-модель: LONG ask, SHORT bid, не p2; первая доступная quote от decision+2s до +10s; первая непригодная→MISSED |
| Fees/slippage | 6bp taker на сторону; 5bp adverse slippage на исполнение поверх bid/ask; spread не вычитать повторно |
| Funding | Screening reserve 10bp/предстоящий funding timestamp; фактический P&L по actual signed funding за удержание, не reserve+actual одновременно |
| RR | netRR≥1.5, netGain/netLoss>0; правильный S/E/T; abs(E−L)≤0.75A |
| Зона | pre-touch Fib до открытия p2; внутренние .382/.5/.618/.786; w=min(0.20A,0.25D); endpoints не для входа |
| Реакция/окно | LONG close≥p2.high+tick, SHORT close≤p2.low−tick; t0,t0+TF,t0+2TF, t0 — закрытие 3-й правой свечи |
| Время | decision delay≤60s; quote age≤2s; TTL10s; safety2.5s |
| HTF | 15m→1h,1h→4h,2h/4h→D1; закрытый close относительно растущей/падающей EMA50, 200 HTF bars |

**Новое решение Владимира, 15.12.2026:** good = исполненная сделка с net P&L>0, bad = net P&L<0 при фиксированных SL/TP/8TF v0.1; primary comparison — улучшение mean net R относительно baseline. Нулевые исходы, NO_DATA, MISSED и неисполненные — отдельно, с coverage. Решение передано основным потоком со ссылкой на первичное событие; точный источник сохранён в локальном реестре решений. Это не принятие фактического fee-tier, account risk или доказательство прибыльности. Формулу R ниже ещё предлагается заморозить перед pilot.

**Не доказано/не определено:** actual fees/fee-tier, размер и market impact, допустимый риск/плечо/просадка, достаточность числа независимых сделок, полное покрытие рынка, availability historical quotes/universe/delistings, схема portfolio и минимальный практически значимый размер улучшения. Предложенные прежде split60/20/20, ablations, bootstrap95%, stress2x — план исследования, не уже выполненные результаты. Нельзя объявить все числа пользовательскими торговыми настройками только потому, что они есть в коде/принятом инженерном checkpoint.

## 5. Главные препятствия к честному replay

1. Нет полного market history/снимка config. Ниже подтверждены лишь небольшие BANKUSDT OHLC/funding samples и листинг trade-архива. Исторические quotes, receive timestamps и as-of universe остаются неподтверждёнными; не обещаем получить их задним числом.
2. Текущий PR2 — synthetic implementation. Research market adapter и полное baseline/ablation/holdout исследование не сделаны. Memory store не durable; полноценная схема/recovery/traceability и независимый аудит остаются открытыми.
3. **Stress blocker:** default `makeFillValidator` использует fixed PROFILE costs. Просто передать doubled costs в replay недостаточно: нужен согласованный cost-aware validator и тесты согласованности READY/fill/accounting. Это отмечено автором PR2 и соответствует просмотренному коду.
4. При неполном actual funding покрытии replay оставляет netPnl=null, не ноль. OHLC exit helper — упрощение (SL-first), не точная модель gap/liquidity/bid/ask. Не выдавать его результат за executable quote replay.
5. Выбор только 94 символов, попавших в этот список сигналов, — conditioned sample. Нельзя делать на ней вывод о всей исторической top100 стратегии. 14–15 декабря — известный development, не будущий holdout.

В рамках аудита посчитан состав экспорта и выполнены ограниченные публичные data probes. Никакой рыночной доходности, оптимизации, запуска сервера или изменения production-кода не было.


## 6. Data/contract coverage audit — 15.12.2026

### Область и доказательная граница

Venue из baseline — Bybit linear USDT perpetual. Экспорт охватывает 94 символа, а runtime universe по defaults — hourly top100 текущего turnover. Ни тот ни другой список не восстанавливает historical as-of universe. Даты видимых событий экспорта перечислены выше; это локальное время неизвестной зоны, не UTC. Проверка публичных данных выполнена **только для BANKUSDT**, не подтверждает покрытие остальных 93 символов или delisted-контрактов. Строки BANK — stage5: это диагностика, не stage3 entry pilot.

| Источник / проба | Что реально подтверждено | Чего это не подтверждает |
|---|---|---|
| V5 `/v5/market/kline`, linear/BANKUSDT, interval 15, ограниченный диапазон 14.12.2026 | Успешный retCode=0 и 2 исторических 15m бара | Полное внутридневное покрытие, исполнение, quotes |
| Тот же endpoint, interval D, limit=200 | 200 последовательных D1 баров 29.05–14.12.2026, без разрывов внутри возвращённой страницы | Более раннюю глубину, warmup для любого события или всех инструментов |
| `/v5/market/funding/history`, limit=2, включая ограниченную историческую пробу | 2 записи для BANK, с funding timestamps/rates | Полноту календаря/ставок за удержание, settlement конкретной позиции |
| `/v5/market/orderbook`, limit=1 | Только текущий L1 snapshot: bid 0.01401 / ask 0.01403 | Исторический spread, последовательность fills, receive-time latency |
| `/v5/market/instruments-info` | Текущий BANK Trading; launchTime=1746694311000; fundingInterval=240min; tickSize=0.00001; qtyStep/minQty=10; minNotional=5; maxMktOrderQty=308750 | Исторические ограничения на момент каждого сигнала или допустимый размер позиции |
| `public.bybit.com/trading/BANKUSDT/` | В листинге 586 дневных файлов, 08.05.2025–14.12.2026 | Содержимое/целостность CSV: файлы не загружались. Trades не равны bid/ask |
| Bybit History Data | Страница перечисляет категории trades/orderbook/mark/index | Конкретный BANK orderbook архив, URL/диапазон/скачивание не подтверждены |
| Mark-price klines | Есть документированный отдельный V5 endpoint | В этом аудите sample не запрашивался; покрытие mark на funding timestamps не подтверждено |

Всего сохранены 7 небольших API-ответов (latest и ограниченные historical probes), не 7 полных наборов. D1 страница не должна описываться как проверка всей истории. Наличие directory links не означает проверку доступности каждого файла. Текущий L1 нельзя использовать как исторический spread. Прокси не понадобился.

Официальные источники:
- [Kline](https://bybit-exchange.github.io/docs/v5/market/kline): страницы до 1000 строк.
- [Funding history](https://bybit-exchange.github.io/docs/v5/market/history-fund-rate): до 200 записей на запрос.
- [Orderbook](https://bybit-exchange.github.io/docs/v5/market/orderbook): текущий snapshot.
- [Instruments](https://bybit-exchange.github.io/docs/v5/market/instrument), [mark klines](https://bybit-exchange.github.io/docs/v5/market/mark-kline).
- [BANK trade directory](https://public.bybit.com/trading/BANKUSDT/), [History Data](https://www.bybit.com/derivatives/en/history-data).
- [Funding Fee Calculation](https://www.bybit.com/en/help-center/article/Funding-fee-calculation): USDT funding = quantity × mark price × rate; positive rate — LONG pays, SHORT receives. Settlement interval может меняться динамически. Открытие/закрытие в ±5s вокруг funding time не гарантирует включение/исключение из расчёта. Следовательно, нельзя экстраполировать текущие 4h на всю историю или назвать boundary funding точным без отдельного правила/данных.

### Издержки и R: фиксированное предложение, ещё не фактические параметры счёта

Переиспользуется `entry-pricing.mjs` PR2: знаменатель — его ex-ante `netLoss` на первой принятой fill quote, **до знания дальнейшего пути**, замороженный на весь trade. Это research risk-unit, не депозитный риск и не гарантированный максимальный убыток: gap может дать net R < −1.

Пусть `d=+1` LONG, `−1` SHORT; `Q=ask` для LONG, `bid` для SHORT; `s=0.0005`, `f=0.0006`, `r=0.001` — fixed hypothesis v0.1. `S` — уже структурно рассчитанный и направленно округлённый стоп.

```
E0 = Q × (1 + d×s)
Xs = S × (1 − d×s)
F  = n × r × E0
R_denom = d×(E0 − Xs) + f×(E0 + Xs) + F  > 0
netPnl_per_unit = d×(Xexit − E0) − f×(E0 + Xexit) − Σ[d×mark_j×rate_j]
netR = netPnl_per_unit / R_denom
```

`Xexit` уже включает adverse exit slippage на bid LONG / ask SHORT; spread отдельно повторно не вычитается. Последняя сумма — signed funding payment, если включение позиции в settlement определено. Положительный receipt увеличивает P&L. Reserve `F` не вычитать повторно из числителя. `n` — число timestamps от decisionAt до maxExitAt включительно по **явному покрытому календарю, доступному as-of decision**, не восстановленному из будущих ставок ради улучшения READY. При отсутствии доказанного as-of календаря screening/R помечать NO_DATA либо применять отдельно согласованный явно сценарный календарь, а не выдавать его за historical fact. Динамический interval — отдельный coverage blocker.

При полном размере q>0 все денежные значения умножаются на q; q=1 — аналитическая единица нормировки, не исполнимый ордер (текущий minQty=10). Фактические fees неизвестны; 6bp/сторону — сценарий v0.1. Если actual funding/mark или settlement-boundary inclusion неизвестны — actual net P&L/R неизвестны; сценарные оценки можно вынести отдельно после согласования, но не смешивать с подтверждёнными метками. Baseline и v0.1 должны использовать тот же знаменатель по своему fill и одинаковый cost/fill contract; разные event populations раскрывать отдельно.

### Ближайший выполнимый pilot и инженерные изменения

Следующий шаг — **data/causality correctness**, не ranking параметров/прибыльности. После получения timezone или epoch-экспорта выбрать заранее один stage3 UTC event, фиксированный source SHA и небольшой контекст base/HTF/D1. Сначала проверить as-of joins/clock mapping, закрытые HTF, 200-bar warmup, frozen ATR/Fib, delayed pivot, идентичность структуры и funnel причин NO_DATA. BANK stage5 из старой таблицы — лишь контрольное сопоставление времени.

Нужны: тонкий historical market adapter поверх существующих downloader/research modules; UTC mapping и безопасный config whitelist; coverage/hash manifest; explicit as-of funding schedule/metadata и mark mapping; durable trace/ledger с версиями. Не создавать второй scanner/parser/replay. До quote-based fill пилота получить подтверждённую historical bid/ask + receive-time схему или отдельно согласовать synthetic/scenario execution. Без этого не заявлять проверку исполнимости. Funding ±5s должен давать отдельную неопределённость либо заранее согласованную консервативную границу, а не скрытое точное значение.

Перед nondefault cost stress нужен cost-aware `makeFillValidator` с согласованностью READY/fill/accounting и тестами; для default v0.1 можно сначала не менять этот участок. Полный replay, grid search, live/shadow и сделки не входят в текущий audit.

**Один следующий вопрос:** в каком часовом поясе был открыт браузер при экспорте `BANKUSDT.txt`, либо можно предоставить обезличенный `/api/results` JSON с epoch-ms, anchors/structureId и безопасным config whitelist? Предпочтительнее JSON; не присылать токены, proxy или сырой config.
