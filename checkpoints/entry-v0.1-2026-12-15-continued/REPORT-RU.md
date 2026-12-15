# Offline checkpoint ENTRY_READY v0.1 — 15.12.2026

**НЕ РЕЛИЗ. Исследовательская реализация; A–C и memory-only D частично проверены.**

## Источники и проверка
- GitHub Vladimir7193/-, baseline ef78c8402bbb3dff6e9dd2ccbd178c992d8832ca; продолжение f5aa8229ed73793ee09a42b6b6fdb6c51e3b2d8f/checkpoints/entry-v0.1-2026-12-15-wip.
- Пользовательский оригинальный ZIP: SHA256 65c269c09fc7321166bf72af87d6251870454d55bec26ed45004085cb4b31c86; все 3 changed-files hashes совпали.
- Использован более новый repository WIP ZIP: SHA256 64f3405616bf54cb9dc0279e822c91b249d67409cf71128925f0bb7203e8903d; 32/32 source-manifest hashes совпали; скачанные artifacts сверены с artifact-manifest. Архивы проверены до распаковки: нет absolute/traversal/backslash/symlink/special entries.
- Новый source ZIP включает только исходники/fixtures/tools. node_modules, runtime data, реальные credentials отсутствуют. Демонстрационные строки baseline .env.example/tests не являются действующими секретами.
- package/lock, server/UI/launchers и оба прежних test-файла byte-identical пользовательскому original checkpoint. Baseline ZIP не менялся. GitHub writes не выполнялись.

## Изменения этой сессии
1. research-structure: midpoint tie Fib выбирает меньший ratio с ограниченной scale-aware floating tolerance; реальное смещение 1e-8 не считается tie.
2. lifecycle: первая обработка сравнивается в exchange time; TTL остаётся local; whitelisted quote перед outbox; неправильный TTL evaluator fail-closed.
3. pricing/rules: единый clock contract; freshness/network ages; funding через exchangeDecisionAt; E внутри inward-tick range; fill E соответствует bid/ask+slippage; immutable frozen context и последняя safety-closed frame; quote whitelist.
4. paper replay: явный offset, dual fill/exit timestamps; timeout/funding в exchange clock; первая quote +2…+10s без cherry picking; actual breach сохраняется с пересчитанным RR; stage5/unknown stages не увеличивают trade totals.
5. offline runner: namespace interface проверяется через /proc/self/net/dev, а не host-mounted sysfs; допускается пустая route table; loopback down для pure, включается только для server suite.
6. Новый настоящий сквозной synthetic fixture из deterministic seed27 (зеркало для LONG), LONG/SHORT × offsets −1h/0/+1h: timeline→frozen→lifecycle→rules→READY→fill validator→paper TP→CLOSED. Это инженерная fixture, не рыночная выборка/прибыльность.

## Выполненный финальный прогон
Linux; Node v26.12.1. Команды из извлечённой Bybit-2q-Fib-Scanner:
```
npm ci --ignore-scripts --no-audit --no-fund
python3 tools/test-offline.py
```
Установлены ровно 8 прежних locked packages; package/lock сохранены.
Runner создаёт отдельный OS user+network namespace (`unshare -Urn`), проверяет only lo / отсутствие внешних IPv4 routes; pure без loopback. Перед server/mock suite включается только lo. Production main не запускался; сетевые адаптеры/Telegram только mocks. Старые server tests создают временные файлы в /tmp и удаляют их; новый слой не создаёт persistent runtime storage.
- root .mjs syntax: PASS.
- Pure: **104/104 PASS** (включая неизменённые 18 engine).
- Server/mock: **6/6 PASS**. Всего **110/110**.
- 240 legacy full-output comparisons; observer/prefix/frozen tests; точные time/quote/funding/rounding границы; store fault injection и дедуп входят в suite. Полный stdout — offline-tests.log.

## Честная requirement-to-test matrix
| Требования | Доказательство | Статус/граница |
|---|---|---|
| Legacy output/exceptions/observer isolation | research-regression + неизменённые engine/server | PASS на synthetic наборах, не Pine parity |
| Pre-p2 Fib/ATR, 10-right availability, 199/200 warmup, future prefix | research-structure/research-regression | PASS покрытых cases; разные начала истории не исчерпаны |
| Fib tie/endpoints/D/width | research-structure | PASS midpoint и displacement, не exhaustive floating proof |
| Stage3-only, stage5 diagnostics/suppression | structure/lifecycle/rules/report tests | PASS покрытых cases |
| Reaction, cancellations, HTF closed EMA seed, retry window | entry-rules/lifecycle | PASS unit + E2E; не все TF прогнаны сквозным сценарием |
| LONG/SHORT pricing, costs/netRR, rounding, funding | entry-pricing/rules | PASS §8 numerical + boundaries |
| Clock local/exchange ±offset, freshness 2s, delay60s, TTL10s | pricing/rules/lifecycle/replay + E2E | PASS constant offsets; clock jumps требуют сегментированного replay |
| READY dedup, attempts, uncertain delivery, outbox TTL | lifecycle | PASS in-memory; реальной доставки нет |
| Failure before/after memory commit, snapshot corruption/schema version | lifecycle/store | PASS limited test adapter; migrations/durable recovery BLOCKED |
| Первый fill +2…+10s, invalid first quote→MISSED | paper replay | PASS synthetic |
| Bid/ask gap exit, timeout, actual funding, breach retained | paper replay | PASS synthetic; OHLC approximate, SL-first |
| Full path timeline→READY→fill→TP→closed | entry-e2e | PASS 6 scenarios, LONG/SHORT × three offsets |
| Full path cancellation/SL/store failures/each TF | unit coverage only | PARTIAL: нет всех сквозных комбинаций |
| Quantity/minNotional/liquidity/real metadata | нет market adapter/size policy | BLOCKED для реальных ордеров; q не назначается |
| Data adapters/server/UI/shadow/live/Windows/Node22 | не интегрированы/не запускались | BLOCKED: отдельное согласование/среда |
| Research baseline ablations/holdout/CI/efficiency | только reporting primitives | NOT DONE; прибыльность неизвестна |

## Известные ограничения и остаток
- MemoryResearchStore — volatile test adapter; `restore(...,{verified:true})` — доверенный in-memory test import, не доказательство crash durability или полноценных migrations. Нельзя включать delivery/live.
- Default makeFillValidator использует fixed PROFILE costs. Nondefault stress replay требует совместимого cost-aware injected validator; не применять default validator как доказательство stress acceptance.
- Lifecycle default0 clock offset совместим со stub tests; production evaluator требует явные finite exchangeNow/clockOffsetMs. Нельзя выводить разрешение live из этого удобства.
- Paper clock offset фиксирован на run; смена clock mapping — отдельные сегменты, не тихое переосмысление timestamps.
- Остаются независимый глубокий аудит, полная requirement traceability, все TF/failure-path E2E и расширенные snapshot/schema validation. A–D целиком не объявляются принятыми.
- Никаких live данных/прокси/Telegram/сделок/production startup, новых deps, durable backend или GitHub writes. Изученные пороги — гипотеза, не совет входить.
