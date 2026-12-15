# XRP causality: boundary/provenance checkpoint — 15.12.2026

**Docs-only checkpoint; изменение логики ожидает отдельного одобрения.** Только read-only аудит и offline synthetic checks. Не backtest, не P&L, не release. Продолжение PR3 `7207c656cd24421837005bdc3e3637587ab0415d`; его head проверен и совпал.

## Результат и граница достоверности

1. Подтверждено по точному PR2 коду: `freezeContext` включает свечу, закрывшуюся **ровно p2.open**, в **Fib и ATR**. Это не обеспечивает known-before-p2 с safety2500ms. Однако исходное ТЗ буквально разрешает close≤p2.open: сначала требуется решение по противоречивому контракту, а не молчаливый фикс.
2. Подтверждены поставленные defaults и происхождение ZIP, но **actual installed runtime/settings исходного запуска не установлены**.
3. **Повтор исходного XRP trace BLOCKED:** прежние market JSON/trace отсутствуют. Новый private state проверен: fixed XRP identity/anchors и единственный earliest stage3 по observedAt подтверждены; см. [дополнение](STATE-SUPPLEMENT-RU.md). Новый рынок не загружался, сигнал не менялся. Прежний OUTSIDE_PRETOUCH_ZONE остаётся коммитированным результатом сценария, не новым пересчётом.

## Boundary: доказательства и предложение на утверждение

Ссылки на исходники ниже — **внутри** PR2 ZIP `checkpoints/entry-v0.1-2026-12-15-stage1/scanner-v0.1-stage1-tests.zip` на PR2 SHA `c0dc057402abc3cd4d0ff4b748a5b2da362815c4`.

- `research-structure.mjs:17` выбирает `close<=p2.open`; `:19–24` использует этот prefix для Fib и ATR, `:36` называет nominal confirmation-close полем availableAt, без safety. `engine.mjs:8–14` подтверждает Fib pivot после 10-й правой свечи.
- `research-structure.test.mjs:16–21` проверяет именно `atrThrough==p2.open` и Fib `<=cutoff`. PASS этих тестов не доказывает safety на pre-touch boundary.
- ТЗ `docs/trading-scanner/entry-research-spec-2026-12-15.md:18,21,53`: safety2500ms; ATR непосредственно перед p2; Fib по закрытиям «не позже» p2.open. Последняя буквальная граница и требование заранее известной сетки требуют согласования.

**Предлагается, не реализовано:** единый eligible prefix для ATR и Fib по `closeAt+2500<=p2OpenAt`. Различать strict-only `confirmationCloseAt<p2.open` и более сильное safety `confirmationCloseAt<=p2.open−2500`; `−1ms` проходит первое, но не второе. Все времена — exchange epoch-ms; бар `[open,open+TF)`, close=`open+TF`, **не** последняя миллисекунда/сделка. Provider last-ms close нормализовать к границе, не создавать 1ms лазейку. Равенство ровно safety deadline допускается, как в `server.closedCandles`.

Выбирать последние **eligible** high/low, при отсутствии пары NO_PRETOUCH_FIB; warmup≥200 eligible bars. ATR seed/update — на том же prefix. Отдельно хранить nominal confirmationCloseAt, modelAvailableAt=close+2500 и actual receive-time, если он известен. Без receive-time это модель availability, не доказательство исторического feed. Для XRP p2.open02:00 последний допустимый 2h close станет00:00. Более старые Fib/A/zone могут измениться — новый результат заранее неизвестен. Альтернатива «ATR02:00, Fib заранее» требует отдельного явно одобренного двухcutoff-контракта.

**Tests после одобрения:** predicate на 0/−2499/−2500/−2501ms; корректная нормализация close; high/low confirmation на p2.open исключается с fallback на старую eligible пару либо NO_PRETOUCH_FIB; 199/200 eligible warmup; все TF и LONG/SHORT; ATR/Fib не меняются от unsafe-boundary/p2/future bars; различение model/receive availability и ±clock offset; прежний XRP prefix invariance10/12/14UTC, неизменная identity и явный before/after trace. Затем существующие регрессии, без оптимизации/замены сигнала.

## Какие проверки выполнены сейчас

- PR2 ZIP SHA256 **`72a1f84ee3598aafa1dd386233facf1fe23b448e936b38ab5c581d1746e863d5`** совпал с прежним pilot.
- Baseline ZIP SHA256 `68b9c8e82fda1f303a771f4ebd1635e8bd0e61db93520259c550d068f7476323`; baseline `server.mjs` byte-identical PR2.
- На извлечённом PR2: `node --test research-structure.test.mjs` → **7/7 PASS**. Дополнительный read-only synthetic characterization подтвердил одновременное включение boundary Fib и ATR; reference safety-prefix выбирает более старую high и другой ATR. Это **не XRP** и не новая production-логика.
- Полные source hashes до/после совпали. Без npm install/server/adapters/network/Telegram. Полный suite не запускался.

## Provenance: что знаем и чего не знаем

| Доказано по поставке/документам | Не доказано об исходном запуске |
|---|---|
| package1.0.0; Node requirement≥22; config defaults tolerance.3%, TF15/60/120/240; warmup2500/topN100 | Installed source/Node identity, реальные config и constructor overrides |
| `server.mjs:193–205` хранит config отдельно от state | Новый state перечитан:231 result; settings/clock/tick/OHLC отсутствуют |
| Runtime tick из instruments API, fallback1e−8 (`:125–129,266`) | Historical XRP tick; pilot1e−8 — сценарий, не metadata доказательство |
| Offset=exchangeTime−localNow (`:239`); observedAt=localNow (`:267,273`) | Historical offset/RTT/receive timestamps |
| Прежний XRP-PILOT описывает Bybit V5 linear2500×2h +200×D1 | Raw responses/normalization сейчас не перевычислены; это не архив actual-run candles cache |

Прочие config/default ссылки: `server.mjs:12–14,28–43,183–194,253–274`; `engine.mjs:5`; `research-profile.mjs:1–2`. Fixed research fees/slippage/zone не являются торговыми настройками пользователя.

Москва UTC+3 снимает display-timezone ambiguity, **не clock skew**. По сохранённым epoch observation17:46:42.536 отстоит от последнего close14:00 на3h46m42.536. При offset≈0 оно позднее; без historical offset точная exchange-delay и даже абсолютная late-classification при произвольном skew не доказаны. Для попадания хотя бы до14:01 нужен offset≤−3h45m42.536s; такого свидетельства нет. Это ослабляет только категоричность вывода о задержке, **не превращает событие в доказанный исполнимый вход**, не исправляет boundary и не меняет прежний условный OHLC zone-reject. Startup-причина неизвестна.

## Тот же XRP: прежнее свидетельство и blocker

XRPUSDT2h SHORT, earliest stage3 по observedAt, identity **`3:-1:1797134400000:1797177600000:1797213600000`**. Прежний `docs/xrp-causality-pilot-2026-12-15/XRP-PILOT-RU.md:7–8,25–36,42–50`: 14.12.2026 10/12/14UTC OUTSIDE_PRETOUCH_ZONE; high confirmation ровно02:00; defaults, tick fallback, offset0, fixed-window assumptions. Это не повторено заново. READY/fill/P&L не рассчитывались.

Прочитаны полные неусечённые PR2/PR3 деревья: market/trace/state в репозитории нет. Позднее пользователь предоставил private state: identity/earliest перепроверены; OHLC/trace в нём нет (см. дополнение). **Не заменять недостающие данные новой загрузкой без решения.**

Минимальный запрос пользователю:

1. Прежний `xrp-pilot/`: `base-bars.json`, `daily-bars.json`, `coverage.json`, `artifact-hashes.json`, `trace.mjs` и его локальные зависимости. Для проверки acquisition-chain также4 `*-web.json`, `normalize.py`, acquisition manifest; желательно `causal-trace.json`. PR2 ZIP уже есть. Expected normalized hashes: base `a40acc13eeda0290aed199196e309dbdec50699d01bf6e99928d799db38340d8`; D1 `b3a309ea3c1e7dcaab496c12c17e0fd7612634d3df413460eed31aba18c51deb`.
2. Для actual-run provenance — contemporaneous sanitized tolerance/timeframes, source hashes реально запущенной версии/Node, clock-offset/status logs; historical tick/cache, если сохранились. Сегодняшний config прошлый run не доказывает. Если снимков нет — UNKNOWN, не реконструировать догадкой.
3. Новый private state уже проверен; повторно state не нужен. Старое сравнение226/226 не переносится на новый231-record snapshot без старого raw export. **Не присылать raw config, proxy/token/chatId/credentials/outbox; не публиковать приватные данные.**

Следующее решение: одобрить точную semantics/test scope и восстановить исходный архив. Только затем реализовать согласованный фикс и повторить **тот же** XRP; отдельно preview/approval любых GitHub writes. Расширенный replay/P&L остаются вне scope.


## Воспроизводимые артефакты этого checkpoint

[Boundary characterization](checks/boundary-audit.mjs), [offline runner](checks/reproduce.py), [результат synthetic](checks/boundary-result.json), [лог 7 тестов](checks/existing-structure-tests.tap), [runtime/source hashes](checks/execution-manifest.json). Исходный ZIP не дублируется: скачать его из [точного PR2 commit](https://github.com/Vladimir7193/-/blob/c0dc057402abc3cd4d0ff4b748a5b2da362815c4/checkpoints/entry-v0.1-2026-12-15-stage1/scanner-v0.1-stage1-tests.zip), затем из корня checkout:

```sh
python3 docs/xrp-causality-pilot-2026-12-15/checks/reproduce.py /absolute/path/scanner-v0.1-stage1-tests.zip
```

Runner проверяет SHA256 ZIP, извлекает во временную папку, запускает только pure characterization и 7 structure tests, сверяет source hashes до/после. Сеть, npm install, server и production adapters не используются. Логи/result/manifest перезаписываются рядом с runner. Зафиксированный запуск: Node v26.12.1/Linux, не Windows/Node22 acceptance. При новой версии Node формат TAP/timings может отличаться. Synthetic raw fixture намеренно задаётся вручную; это unit characterization freezeContext, не end-to-end XRP signal.

[Publication manifest](publication-manifest.json) фиксирует SHA256 остальных 7 файлов пакета; сам manifest исключён из своего списка.


## Дополнение после нового state
[STATE-SUPPLEMENT-RU.md](STATE-SUPPLEMENT-RU.md): fixed signal и earliest selection подтверждены на новом231-record snapshot; actual settings/clock/OHLC replay всё ещё UNKNOWN/BLOCKED. Это superseding docs-only preview вместо ранее одобренного, но не исполненного req_t1w8zn1dadpgmjax18t0. Logic fix не разрешён.
