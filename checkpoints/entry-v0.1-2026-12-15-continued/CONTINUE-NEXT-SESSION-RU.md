# Продолжение offline checkpoint — 15.12.2026

НЕ РЕЛИЗ. Сначала прочитать REPORT-RU.md, source-manifest.json и исходные spec/plan на baseline ef78c8402bbb3dff6e9dd2ccbd178c992d8832ca. Источник предыдущего WIP — f5aa8229ed73793ee09a42b6b6fdb6c51e3b2d8f. Проверить artifact/source SHA, безопасно распаковать source ZIP в новую изолированную копию.

Финальный suite этого ZIP: 104 pure +6 server/mock PASS под Linux Node26.12.1, OS `unshare -Urn`, loopback только server tests. Package/lock не менялись. Команды/ограничения и partial matrix — REPORT-RU.md; старый TEST-REPORT.txt внутри исходников относится baseline, НЕ этому продолжению.

Исправлены Fib tie, clock contract, inward range/fill validation, replay clocks и runner. Добавлены шесть реальных synthetic E2E LONG/SHORT с offsets −1h/0/+1h. Остались unit-only failure paths/all TF, полноценная traceability, snapshot/schema hardening и независимый аудит. Memory-only D, никакой durable recovery.

Перед следующими изменениями согласовать объём/бюджет. Не расширять разрешение: live/network adapters/proxy/Telegram/trades/production main, новые deps/durable backend и GitHub writes требуют отдельного согласования. Сохранение checkpoint не означает release/merge/live. Не использовать пользовательский proxy.

Clock: local decisionAt/receivedAt/fillAt/exitAt/validUntil; exchange t0/closeAt/quoteAt/maxExitAt/funding timestamps; offset=exchange-local. В READY offset явный. Stress replay с nondefault costs требует cost-aware injected fill validator, не default makeFillValidator.
