# Продолжение после test-only этапа1

Не release. Исходный GitHub checkpoint `11045be248815c392f012fb96b9d565ee9f35e44`, draft PR2; stage1 пока локальный, GitHub writes не было.

Прочитать REPORT-RU.md, source-manifest.json и artifact-manifest.json. Проверить SHA256 и безопасно извлечь `scanner-v0.1-stage1-tests.zip` в новую копию. 34 исходных файла исходного checkpoint не изменены, добавлен только entry-alltf-e2e.test.mjs. package/lock те же. Последний фактический Linux Node26.12.1 прогон: **272 pure +6 server/mock =278 PASS**; исходный неизменённый110 перед расширением тоже воспроизведён.

Изоляция: `unshare -Urn`, только lo; pure lo down/server mock lo up, чистые env/HOME/TMPDIR. Offline install locked deps без scripts, сеть только отдельно и явно разрешённый acquisition exact lockfile tarballs. Новых deps нет. Не запускать production main/adapters/proxy/Telegram/orders. Не использовать пользовательские credentials.

Новая168-case матрица покрывает все4 TF, обе стороны,24 fixed-offset TP happy paths, limited failures, future-HTF exclusion; ограничения fault injection перечислены в REPORT. Полной A–D acceptance нет. Memory store не durable. Custom-cost stress не проверен, требует cost-aware injected validator вместо default fixed PROFILE validator.

Этап1 завершён; следующий шаг — запросить scope/budget на snapshot/schema hardening, затем полную traceability и независимый аудит. Не менять логику по прежнему test-only разрешению. GitHub save/merge/release, durable product backend, новые deps и любая live-интеграция требуют отдельных разрешений. Старый TEST-REPORT.txt — baseline.
