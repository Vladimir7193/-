# Новое private state: безопасная проверка — 15.12.2026

Docs-only дополнение. Production-логика не менялась; raw state/outbox не публикуются. Источник: новый приватно предоставленный пользователем `state.json`, SHA256 `52d96ca11ab619eff3d8e43a00dd3b7be70ccb0a02283720bc4f716170d114d1`, 387224 байта. Это проверка содержимого снимка, не криптографическое доказательство его runtime происхождения.

## Что подтверждено
- Schema version1, корень только `version/seen/outbox/results`; 231 result, 231 seen, 129 outbox; stage3 —184. Ключи results уникальны и присутствуют в seen. Тексты outbox исключены из отчётов.
- Fixed XRPUSDT120 SHORT stage3 имеет прежний structureId `3:-1:1797134400000:1797177600000:1797213600000`, прежние3 anchors, detectedAt1797235200000 и observedAt1797270402536 (14.12.2026 17:46:42.536UTC /20:46:42.536Москва). Он единственный earliest stage3 по observedAt среди184 записей текущего снимка, без ничьих; XRP120 SHORT stage3 candidate ровно1. Сигнал не подменён.
- lastSeenAt=observedAt; candleCloseAt1797264000000 (14.12 16:00UTC), active=false. Эти поля — сохранённые результаты, не свечная история. observedAt сохраняется при повторном обнаружении: PR2 ZIP `server.mjs:269–274`.
- Временной диапазон **results observations**, не candle coverage:14.12 17:46:42.536—15.12 10:45:18.541UTC. Встречаются TF15/60/120/240, но это не доказывает полный contemporaneous config, топN, warmup или неизменность настроек.
- Прежний checkpoint описывал226 results и сравнение с text export; новый снимок содержит231. Старого raw snapshot/export здесь нет: тождество всего нового файла прежним226/226 НЕ заявляется; fixed row повторно подтверждён независимо.

## Чего по-прежнему нет
Config, installed source/Node identity, historical tick, clock offset/RTT/receive times, OHLC-массивов, coverage/hashes исходного pilot и trace. Совместимость schema с поставленным кодом (`server.mjs:193–205`) не доказывает, что именно он исполнялся: config хранится отдельно; saveState сохраняет только4 поля. `active=false` не является доказательством отмены/stop: init сбрасывает active (`:198`), а scans также обновляют его (`:268–274`).

Состояние не даёт повторить OUTSIDE_PRETOUCH_ZONE по свечам, проверить boundary outcome или восстановить actual settings. Нет нового XRP causal replay, новых market fetch, P&L, расширения scope или разрешения logic fix. Условный вывод о clock skew и прежний сценарный reject не изменены. Минимальный следующий материал: исходный pilot base/D1+coverage+hashes+trace; для runtime — contemporaneous sanitized settings/source identity/tick/offset, если сохранены. Raw state повторно присылать не нужно.

## Воспроизводимость и приватность
`python3 checks/audit-state.py /private/path/state.json > /tmp/state-result.json`

Скрипт offline/read-only, stdlib Python3, assertions identity/anchors/rank/uniqueness; вывод только allowlist. Результат: [checks/state-result.json](checks/state-result.json). Private вход не включён; outbox text, Telegram destinations, credentials и прочие symbols не экспортируются. Переиспользованы ранее проверенные ZIP hash и7/7 tests; production sources не менялись, suite заново не запускался.
