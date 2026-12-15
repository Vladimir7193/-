# Checkpoint 15.12.2026 — продолжение следующей сессии

НЕ РЕЛИЗ. Новый код — незавершённый прототип; даже синтаксическая проверка и тесты изменённой версии ещё не запускались.

## Основа
- Репозиторий: Vladimir7193/-.
- Baseline: commit ef78c8402bbb3dff6e9dd2ccbd178c992d8832ca, сканер v1.0.0, не LIVE 2.0. Исходный архив не изменён.
- ТЗ: docs/trading-scanner/entry-research-spec-2026-12-15.md на baseline commit.
- Профиль v0.1 принят как фиксированная исследовательская гипотеза, не как доказанная торговая стратегия.
- Прежние 24/24 pass (18 engine +6 server/mock) относятся ТОЛЬКО к неизменённой v1.0.0, не к этому прототипу. Runtime того прогона: Node 26.12.1, Linux.

## Сохранено
- scanner-v0.1-incomplete-checkpoint.zip — самостоятельный исходник с package/lock и прежними тестами. SHA256: 65c269c09fc7321166bf72af87d6251870454d55bec26ed45004085cb4b31c86.
- Изменены только engine.mjs (общий scanCore и observer), добавлены research-profile.mjs и research-structure.mjs (первичный frozen-context/timeline). Хеши — changed-files.json.
- Фаза A частичная; B — непроверенный прототип. C (pricing/rules) и D (lifecycle/memory-store/paper replay) ещё отсутствуют. Сервер/UI с новым слоем не интегрированы.
- Разработка приостановлена, активных процессов нет.

## С чего начать
1. Прочитать этот файл, ТЗ и implementation-plan-v0.1-2026-12-15.md; распаковать checkpoint в отдельную копию, сверить хеши.
2. Сначала review трёх изменённых файлов и синтаксическая проверка. Проверить, что scanCore/observer не меняют прежние outputs и исключения. Не подключать observer к production server.
3. Дополнить фазу A: requirement-to-test matrix и детерминированные synthetic fixtures. Прогнать прежние тесты без ослабления assertions и новые проверки legacy parity, префиксов/будущих баров, frozen Fib/ATR до p2, stage3-only/stage5 diagnostics, suppression/приоритетов, warmup/tie/gap/time boundaries. Runtime только с заблокированным на уровне ОС выходом в сеть; loopback лишь для server API tests.
4. Исправить и принять B по тестам; затем реализовать C: reaction, закрытый HTF, свежие quotes, LONG/SHORT pricing/rounding, funding и netRR точно по ТЗ.
5. Реализовать только memory-only D: lifecycle, идемпотентность, инъекции ошибок, synthetic paper replay с задержками. Не заявлять durable recovery.
6. Подготовить новый source ZIP, результаты/команды/runtime/hash и честную матрицу покрытия с partial/blocked.

## Границы разрешения
Разрешена автономная реализация A–C и memory-only D на тестовых данных, без изменения baseline. Новые зависимости и постоянное хранилище/backend требуют отдельного согласования; package/lock не менять. Восемь прежних lock-зависимостей разрешено устанавливать изолированно без lifecycle scripts.

Live-загрузки, прокси, отправки Telegram, сделки, production main/launcher/timers запрещены без нового разрешения. Stage3 — входы, stage5 — диагностика. Windows/Node22, Pine parity, live и прибыльность не подтверждены. Сохранение этого checkpoint в GitHub не разрешает merge, релиз или автоторговлю.
