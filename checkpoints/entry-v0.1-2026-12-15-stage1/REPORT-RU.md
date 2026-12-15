# Этап 1: all-TF E2E / critical failure tests

15.12.2026. Исходный commit `11045be248815c392f012fb96b9d565ee9f35e44`, draft PR #2. **Локальный test-only checkpoint, не release и не полная приёмка A–D.**

## Итог

- Исходный неизменённый suite: **104 pure +6 server/mock =110/110 PASS**, exit0 (`unchanged-offline-tests.log`).
- Финальный расширенный suite: **272 pure +6 server/mock =278/278 PASS**, exit0 (`expanded-final-tests.log`). Root `.mjs` syntax checks PASS.
- Добавлено **168 тестов в одном новом `entry-alltf-e2e.test.mjs`**. Все прежние 34 исходных файла побайтово совпадают с source-manifest checkpoint: **логика, package/lock, server/UI/launchers, старые тесты не менялись**. Доказательство: `baseline-immutability.json`; новый `source-manifest.json` содержит 35 файлов.
- Новые зависимости не добавлялись. Production main, реальные market/Telegram adapters, пользовательский proxy, сделки не запускались; GitHub writes/merge/release нет. Никакого persistent backend продукта не создавалось. Эта папка — административные документы/артефакты.

## Инфраструктура и отдельное получение зависимостей

Linux, Node v26.12.1, npm11.20.0, Python3.15.1. Preflight `unshare -Urn`: namespace отличается от parent, только lo, внешних IPv4 routes нет; IPv6 записи только lo. Проверка прошла до тестов.

Первая offline install остановилась ENOTCACHED; тесты не начинались. Работа не обходила blocker. После отдельного разрешения Владимира «Разрешаю загрузку по lockfile» приобретены только 4 отсутствовавших tarballs из исходных 8: ip-address10.7.7, smart-buffer4.2.0, socks2.8.11, socks-proxy-agent8.0.5. Для каждого прямой exact `resolved` URL registry, никаких proxy, SHA512 bytes точно совпал с lockfile `integrity`, сохранён также SHA256. Остальные 4 tarballs были в существующем cache. Итоговый `npm ci --offline --ignore-scripts --no-audit --no-fund` прошёл внутри namespace без сети, с lockfile-integrity npm для всех packages. Доказательства: `locked-acquisition-evidence.json`, `locked-acquisition.log`, `npm-ci-offline-approved.log`.

Сам acquisition был отдельно от тестов. Никакие install scripts не запускались. Тесты — чистое окружение с отдельными HOME/TMPDIR, без proxy/secrets/NODE_OPTIONS/NODE_PATH/PYTHONOPTIMIZE. `tools/test-offline.py`: pure при lo down; затем только lo up для неизменённых server/mock tests, HTTP listener 127.0.0.1. Чтение server module тестом не было запуском production main.

## Новая матрица — 168 кейсов

В каждом тесте настоящий `buildResearchTimeline` создаёт frozen stage3 context; lifecycle использует настоящий evaluator, replay — настоящий `makeFillValidator` с исходными PROFILE costs. READY-stub нет. Цены seed27 синтетические, время resampled под TF; это проверка инженерной цепочки, не рыночная выборка/доходность. Mirror даёт LONG, оригинал SHORT.

| Сценарий | TF / стороны / offsets | Число | Проверки |
|---|---|---:|---|
| timeline→frozen→READY→fill→TP→CLOSED | 15/60/120/240 × LONG/SHORT × −1h/0/+1h | 24 | Closed HTF join; dual fill clocks; positive synthetic PnL; applyPaper; terminal retry не создаёт повтор |
| Historical TP/SL touch до READY | все TF × обе стороны ×0 | 8 | Реальный cancellation evaluator; CANCELLED/HISTORICAL_LEVEL_TOUCHED; outbox пуст |
| Stage5, replacement, suppression | все TF × обе стороны ×0 | 24 | После NO_DATA WAITING; interface fault injection stage/anchors/armed; CANCELLED; READY/outbox нет |
| NO_DATA→следующее разрешённое закрытие | все TF × обе стороны ×0 | 8 | Настоящий timeline продолжения той же structure; attempts NO_DATA,READY; один outbox |
| Late first process; gap/backfill; initial backfill | все TF × обе стороны ×0 | 24 | NO_REPLAY_ENTRY; gap именно GAP_BACKFILL; no READY/outbox |
| Первая fill quote invalid, следующая valid | все TF × обе стороны ×−1h/0/+1h | 24 | MISSED/QUOTE_ERROR, entry null; не выбирать удобный поздний tick |
| SL gap | все TF × обе стороны ×0 | 8 | CLOSED/SL; реальная executable side+adverse slippage, не S; net loss сохранён |
| Delayed timeout | все TF × обе стороны ×−1h/0/+1h | 24 | CLOSED/TIMEOUT; exchange exit=maxExitAt+5000; local/exchange mapping |
| Fault beforeCommit / afterCommit | все TF × обе стороны ×0 | 16 | rollback либо сохранение commit; unhealthy blocks outbox/retry; trusted memory restore и один READY |
| Future незакрытый HTF poison bar | все TF × обе стороны ×+1h | 8 | Новый HTF не влияет на READY/EMA/htfCloseAt; включает D1 для 120/240 |
| **Итого** | | **168** | Полные имена/результаты в `stage1-scenario-matrix.csv` |

Fault injection меняет явно указанную границу входа между модулями; она не доказывает, что каждый такой market/adapter failure уже реконструирован естественным многобарным market path. Historical cancellation инъецируется в barsSinceP2, а stage/replacement/suppression — в frame после реального timeline. Happy/retry/gap используют реальные timeline и checks неизменности structure. Такая граница теста указана намеренно, чтобы не выдавать synthetic coverage за исчерпывающий E2E всех событий.

## Первый неуспешный новый прогон и исправление теста

Первый expanded pure run:232 total,224 PASS/8 FAIL. Только новые gap cases: наивное плоское продолжение seed27 подтверждало новый opposite pivot через два бара и закономерно давало новый REJECTED context вместо предполагавшейся той же structure. Это **ошибка fixture**, не доказанный дефект логики. Исправлено только продолжение: оно удерживает прежнюю структуру без нового opposite pivot; добавлены явные assertions прежнего structureId и context.ok. Ожидания GAP_BACKFILL/NO_REPLAY_ENTRY не ослаблены. Сохранены `expanded-first-run.log` и `entry-alltf-e2e.first-draft.mjs.txt`. После исправления полный238 suite PASS, затем добавлены clock failure/HTF controls и финальный278 PASS. Промежуточный238 лог не отдельный deliverable; финальный лог —278.

## Что не утверждается

- Snapshot/schema hardening и migrations не выполнены. MemoryResearchStore остаётся volatile trusted test adapter; restore с verified:true — не доказательство durability.
- Custom-cost stress **исключён из этапа**: default makeFillValidator fixed PROFILE, cost-aware injected validator пока не разработан.
- Полная requirement→code→test traceability, все комбинации failure×TF×clock и независимый аудит не выполнены. Эта матрица только нового этапа, не замена полной сверке ТЗ.
- Exact day-boundary/safety/clock-jump combinatorics не исчерпаны; fixed offsets не clock jumps. Node22/Windows не проверены. Real metadata/liquidity/sizing и market adapters не добавлены.
- Исходный archived TEST-REPORT.txt остаётся baseline, не этим отчётом. A–C/memory-only D целиком не приняты. Профит synthetic TP не является рыночной прибыльностью.

## Следующий шаг только после нового согласования

1. Snapshot/schema validation hardening: сначала schema/invariant и negative-test plan; при разрешении — узкие logic changes и tests. Не durable backend.
2. Полная requirements/code/tests reconciliation с честными PASS/PARTIAL/BLOCKED.
3. Независимый аудит.

GitHub save требует отдельного approval. Для сохранения готовы source-only `scanner-v0.1-stage1-tests.zip`, 35-file source-manifest, логи, acquisition/integrity evidence, этот REPORT и CONTINUE. Бюджет/фактический расход отслеживает основной поток; новых этапов этим отчётом не разрешено.
