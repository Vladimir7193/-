# Фактически выполненные проверки — 15.12.2026

НЕ РЕЛИЗ; общий финальный прогон WIP и end-to-end не выполнены.

Среда координатора: Linux, Node v26.12.1. Runtime-тесты в отдельном OS network namespace `unshare -Urn`; для server API включён только lo, внешняя IPv4 маршрутизация отсутствует. Установка ровно восьми прежних lock-зависимостей: `npm ci --ignore-scripts --no-audit --no-fund`. Package/lock неизменны.

Прямые проверки координатора:
- Синтаксис первоначальных engine/research-profile/research-structure: PASS.
- Неизменённые engine.test.mjs: 18/18 PASS на checkpoint.
- Неизменённые server.test.mjs: 6/6 PASS, mock transport/Telegram, loopback API; не production main.
- Дополнительные research-regression: 6/6 PASS: 240 full-output legacy сравнений, типы/тексты исключений, observer mutation isolation, observer+timeline prefix invariance (6 seeds x5 cutoffs), gaps/alignment. Это другой набор, не прежние 6 server tests.
- research-structure.test.mjs: 6/6 PASS (pre-p2 ATR/Fib, availability, future bars, warmup199/200, stage5, unavailable Fib, endpoints, gap/alignment).
- entry-lifecycle.test.mjs: 8/8 PASS на состоянии до финальной упаковки: dedup/TTL, NO_DATA retries, backfill, suppression, restart/open, store faults before/after commit, snapshot version/corruption.

Сообщённые авторами модулей локальные результаты (не заменяют финальный общий прогон): pricing/rules первоначально19/19 PASS; paper22/22 PASS. После этого pricing/rules редактировались и работа прервана, поэтому финальные файлы НЕ считать проверенными этими цифрами. Независимый аудит не выполнен.

Известный воспроизводимый дефект review: математический midpoint между ratio .5 и .618 может выбрать .618 из-за floating-point расстояний (1.280300000000011 против1.2802999999999969), хотя правило tie требует меньший ratio. Исправление/тест ещё не сделаны.

Сырые доступные логи сохранены внутри verification-logs.zip. Никаких выводов о прибыльности/Windows/Node22/Pine parity/live/durable recovery.
