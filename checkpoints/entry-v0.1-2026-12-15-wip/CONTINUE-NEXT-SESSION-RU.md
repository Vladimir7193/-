# Продолжить следующую сессию — 15.12.2026, срочный WIP

**НЕ РЕЛИЗ. Остановлено по срочному распоряжению пользователя сохранить текущее состояние. Общая интеграция и финальная верификация НЕ завершены.**

## Источники
- Baseline GitHub commit `ef78c8402bbb3dff6e9dd2ccbd178c992d8832ca`, пакет1.0.0, не LIVE2.0. Исходный ZIP baseline не менялся.
- ТЗ: `docs/trading-scanner/entry-research-spec-2026-12-15.md` на baseline.
- В этой папке: исходный пользовательский `scanner-v0.1-original-checkpoint.zip` (SHA25665c269c09fc7321166bf72af87d6251870454d55bec26ed45004085cb4b31c86), его `ORIGINAL-CONTINUE-NEXT-SESSION-RU.md`, принятый implementation plan, текущий WIP ZIP, source-manifest, результаты/логи.
- Хеши всех публикуемых файлов — artifact-manifest.json; внутри WIP только исходники/fixtures, без node_modules/data/секретов.

## Что имеется
Сверены baseline и оригинальный checkpoint: ровно engine.mjs modified, research-profile/research-structure added; остальные baseline-файлы byte-identical. Изолированно подтверждены прежние18engine+6server и дополнительные regression/frozen/lifecycle tests — см.TEST-RESULTS-RU.md. Добавлены pure pricing/rules, memory store/lifecycle, synthetic replay/report, тесты и Linux offline runner. Production server/UI не интегрированы и не изменены.

## С чего начать
1. Скачать эту папку через GitHub connection, сверить artifact-manifest/source-manifest, распаковать WIP в отдельную копию, прочитать ТЗ/план/оригинальную инструкцию. НЕ доверять старому TEST-REPORT.txt как отчёту WIP.
2. Сначала syntax/review ВСЕХ новых модулей. Работа pricing/rules оборвалась во время исправлений: проверить фактическое наличие всех фиксов и тестов, не предполагать их завершёнными.
3. Исправить обнаруженный floating-point tie в freezeContext: математическое равенство расстояний между .5/.618 иногда выбирает .618, требуется меньший ratio. Добавить точный regression.
4. Особое внимание контракту часов: decisionAt/receivedAt локальные, quoteAt/closeAt exchange. Pricing/rules планировались с exchangeDecisionAt=decisionAt+clockOffsetMs; lifecycle пока сравнивает local decisionAt с t0 напрямую, это НЕ согласовано. Согласовать UTC-контракт, проверить±offset и границы60s/2s/10s, funding/maxExitAt и replay clocks.
5. Проверить priceEntry E внутри показанного inward-tick range; validateExecution E соответствует bid/ask+slippage, current structure/история отмен проверены на fill; whitelist quote полей перед outbox. Эти исправления были начаты, статус подтвердить чтением.
6. Прогнать неизменённые старые assertions и все новые тесты, затем добавить настоящий сквозной synthetic LONG/SHORT scenario (timeline→lifecycle→rules→READY→fill→exit), fault injection и честную requirement-to-test matrix. Нынешние unit passes НЕ означают end-to-end acceptance. API replay: replayReady(ready,events,{validateFill:makeFillValidator({metadata}),funding}); quote событиям нужны tradable:true и validationContext:{frame,exchangeNow,clockOffsetMs,metadata?}. Проверить фактический контракт кода.
7. Команда для Linux после проверки runner: `python3 tools/test-offline.py --pure` (без прежних npm deps); полный набор после `npm ci --ignore-scripts --no-audit --no-fund`: `python3 tools/test-offline.py`. Runner требует разрешённых ОС user/net namespaces; если недоступны — НЕ заменять сетевой изоляцией только mocks. Runtime сеть блокирована ОС, loopback только server tests. Сам runner ещё не прогонялся целиком на финальном ZIP.
8. Завершить coverage matrix с partial/blocked и новый воспроизводимый отчёт+хеши. Durable migrations/recovery, live/shadow/адаптеры, Windows/Node22, данные эффективности и публикация новых изменений требуют своего допуска/проверки.

## Разрешённый объём и запреты
Пользователь одобрил автономные A–C и только memory-only D на synthetic/offline данных; параметры — фиксированная гипотеза, не стратегия с доказанной прибыльностью. Stage3 вход, stage5 диагностика. Новые зависимости и постоянное хранилище не разрешены; package/lock не менять. Не запускать production main/launcher/timers, live-загрузки, прокси, Telegram, реальные сделки. Не использовать/копировать пользовательский прокси. Разрешение срочного сохранения относится к этому WIP, не merge/release/автоторговле/будущим GitHub writes.

## Запрос для следующей сессии
«Продолжи scanner v0.1 из `checkpoints/entry-v0.1-2026-12-15-wip/CONTINUE-NEXT-SESSION-RU.md` в GitHub Vladimir7193/-. Сначала проверь хеши и фактическое состояние WIP, исправь указанные tie/clock/replay замечания и выполни изолированные offline regression+end-to-end tests. Затем заверши A–C и memory-only D по ТЗ и покажи честную матрицу покрытия. Без live, прокси, Telegram, сделок, новых зависимостей и постоянного хранилища; новые GitHub writes только после согласования».
