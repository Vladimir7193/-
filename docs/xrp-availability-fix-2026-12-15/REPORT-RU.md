# XRP: единый safety-prefix Fib/ATR — 15.12.2026

**Локальный исследовательский patch; не release. Точный XRP before/after BLOCKED: отсутствует исходный OHLC файл.** Предыдущий `OUTSIDE_PRETOUCH_ZONE` сохранён как прежнее свидетельство, а не выдан за новый прогон. Entry/READY/fill/доходность не рассчитывались.

## Разрешённый объём
Владимир согласовал `closeAt + 2500 ms <= время второй вершины` для Fib **и** ATR, один прежний XRP, без подбора параметров и широкого бэктеста. Изменены только исследовательский контекст и его тесты. Нет live-запросов, прокси, установки пакетов, production server, Telegram, сделок, внешних записей или merge. Параметры PROFILE, engine, package/lock, pricing/rules/lifecycle не изменены.

## Восстановленные источники (immutable)
- PR2 head `c0dc057402abc3cd4d0ff4b748a5b2da362815c4`, `checkpoints/entry-v0.1-2026-12-15-stage1/scanner-v0.1-stage1-tests.zip`, SHA256 `72a1f84ee3598aafa1dd386233facf1fe23b448e936b38ab5c581d1746e863d5` — именно источник прежнего XRP pilot. ZIP проверен; source hashes совпали с PR3 execution-manifest для всех 35 файлов.
- PR3 head `a3946f07d40f3112536fd0146ecb3999fbb90dd5`: `docs/xrp-causality-pilot-2026-12-15/{HANDOFF-RU.md,XRP-PILOT-RU.md,checks/execution-manifest.json}`. Это основание прежнего результата и missing-data blocker.
- main tree `49ac31b76639a6cd51d5a20590e404d1632cd7ca`: `candles.zip`. Проверено только нужное XRP окно, не replay других рынков.
- Новый private `state.json`: 246 results; earliest stage3 по `(observedAt,symbol,timeframe,structureId)` снова тот же XRP2h. Raw state/outbox в пакет не включены.

## Что означает timestamp второй вершины
Это **открытие свечи p2**, exchange epoch-ms, а не timestamp сделки/high/low внутри свечи:
1. `server.mjs` нормализует kline `time:Number(r[0])`; `closedCandles` считает close как `time+intervalMs(tf)`.
2. `engine.mjs` `pivotAt` возвращает `time:bars[p].time`; `early` переносит `p2.time` в `pivotTime` и anchors.
3. `research-structure.mjs` находит бар по anchor.time; cutoff берёт `bars[i2].time`.
4. Прежний pilot явно использует p2.open 14.12.2026 02:00UTC. Внутрисвечное точное касание неизвестно по OHLC и не восстанавливалось.

Канонический интервал `[open, open+TF)`; nominal close=`open+TF`, не последняя миллисекунда/сделка. Для любых provider last-ms полей адаптер обязан сначала нормализовать границу. Этот patch не добавляет адаптер и не принимает provider close поле вообще. Clock offset к cutoff не прибавляется: оба аргумента уже exchange epoch-ms. Actual receive time неизвестен; model availability не доказывает доступность исторического feed.

## Patch
Один `preTouchEligible(closeAt,p2OpenAt)` с `PROFILE.safetyMs=2500`. Один и тот же eligible prefix используется для:
- warmup≥200;
- Fib high/low, включая полную 10-барную правую confirmation;
- ATR14 seed и всех updates.

Последняя более новая неeligible Fib-опора не используется: выбирается предыдущая подтверждённая пара; без пары — `NO_PRETOUCH_FIB`. На выровненных разрешённых TF исключается ровно бар, закрывающийся в p2.open. Для XRP p2.open02:00 последний разрешённый close станет00:00, modelAvailableAt00:00:02.500.

Для audit добавлены `high/lowConfirmationCloseAt` (nominal), `high/lowAvailableAt=confirmationCloseAt+2500` (модель), `atrAvailableAt`, `safetyMs`, `eligibleBarCount`, `availabilityRule`. **Семантика существующих high/lowAvailableAt исправлена**: раньше поле означало nominal close. Восстановленный код не имеет потребителей этих полей кроме тестов. `atrThrough` остаётся nominal close; `preTouchCutoff` остаётся p2.open. `t0`, firstStructureAvailableAt, clocks/lifecycle и strategyVersion намеренно не менялись: это отдельный контракт. Fingerprint результата различается новым `availabilityRule`, это не опубликованная версия торговой стратегии.

## Фактические проверки
Linux / Node v26.12.1, штатный `tools/test-offline.py --pure`, отдельный OS user/network namespace, только lo в down, внешних IPv4 routes нет.

| Проверка | Результат |
|---|---:|
| Исходный stage1 pure suite | 272/272 PASS |
| Patched pure suite | 297/297 PASS |
| Новые availability cases | 25/25 PASS |
| Syntax всех root `.mjs` | PASS |
| Baseline/patch source unchanged во время прогона | PASS |
| Legacy engine full outputs/ошибки/observer prefixes | PASS в pure suite |
| Server/mock suite | НЕ запускался; server не менялся, deps не устанавливались |
| Exact XRP before/after | BLOCKED, исходный base-bars отсутствует |
| Optional exact-XRP trace runner | Syntax проверен; рыночный путь НЕ исполнен |

25 новых cases: predicate 0/−1/−2499 reject и −2500/−2501 accept; invalid timestamps; все4TF×LONG/SHORT: общий prefix/ATR oracle, high или low confirmation на границе исключается и берётся старая пара; no-pair reject;199/200 **eligible** warmup; неизменность A/Fib/zone от unsafe-boundary/p2/future OHLC. Existing prefix invariance также PASS. Это synthetic/pure tests, не новые рыночные результаты. В прежних 7 structure tests изменены только ожидания, прямо противоречащие согласованному новому cutoff (ATR prefix и warmup); остальные assertions сохранены. Все остальные прежние тесты byte-identical.

## Тот же XRP: что можно и нельзя сравнить
Identity **`3:-1:1797134400000:1797177600000:1797213600000`**, XRPUSDT120 SHORT, p2 0.7933/14.12 02:00UTC.

| Поле | Прежний сохранённый pilot | Новый exact-data replay |
|---|---|---|
| Структура | Совпала со state | Не пересчитывалась; identity в новом state подтверждена |
| Closes проверки | 14.12 10/12/14UTC | BLOCKED |
| ATR A | 0.0076790501415743935 | UNKNOWN |
| Fib ratio / L | .382 / 0.7869252 | UNKNOWN |
| Half-width w | 0.0006313000000000013 | UNKNOWN |
| Zone result | OUTSIDE_PRETOUCH_ZONE | UNKNOWN, прежний отказ не отменён |
| READY / entry / P&L | Не рассчитывались | Не рассчитывались |

Числа слева — цитата прежнего `XRP-PILOT-RU.md`, **не независимо повторённый расчёт**. Нельзя утверждать, что новый cutoff сохранил или поменял отказ, пока нет точного входа.

### Почему candles.zip не заменяет original base-bars
Прежний fixed window:2500×2h opens **20.05.2026 06:00—14.12 12:00UTC**. XRP120 из candles.zip:2500 opens **21.05 02:00—15.12 08:00UTC**. После удаления будущих баров остаётся2490, не хватает10 первых баров; ATR seed и фиксированное окно отличаются. Даже если различие ATR очень мало, это не hash-identical повтор. Не дополняли его свежей загрузкой и не подменяли другим случаем.

Минимально нужен прежний **`base-bars.json`** SHA256 **`a40acc13eeda0290aed199196e309dbdec50699d01bf6e99928d799db38340d8`**. Для узкого Fib/ATR/zone до/после D1 не требуется. Для полного прежнего HTF trace нужен также daily-bars SHA256 `b3a309ea3c1e7dcaab496c12c17e0fd7612634d3df413460eed31aba18c51deb`; для acquisition-chain — wrappers/normalizer/coverage. Actual installed source/config, historical offset/tick/receive times по-прежнему UNKNOWN. Не присылать сырой config/credentials/outbox.

## Какие условия отделяют хорошие входы от плохих?
Эта работа проверяет **корректность причинного допуска**, не предсказательную силу. Из одного отклонённого XRP нельзя определить good/bad, полезность safety/zone фильтра или прибыльность. Safety исправляет использование недоступных данных; это необходимо для честного исследования, но не доказанный экономический фильтр. Frozen zone, реакция, HTF, timely observation, executable quote и netRR/издержки — отдельные гипотезы/ограничения. Их вклад потребует отдельно согласованной серии сопоставимых событий, заранее определённых исходов и независимой проверки; это не выполнялось и сейчас не расширялось.
