# state.json: привязка времени и выбор одного stage3 pilot

15.12.2026. Исторический аудит state до загрузки свечей; последующий выполненный этап описан в XRP-PILOT-RU.md. Продолжение checkpoint PR №3. Основание: Владимир подтвердил timezone браузера Москва UTC+3, затем предоставил state.json в ответ на запрос JSON. Исходный файл остаётся в chat attachments; не копировать raw state/config/outbox в GitHub. Только локальный read-only аудит; новых рыночных данных, replay, тестов и внешних изменений нет.

## Безопасность и схема

Файл 377 557 bytes; SHA256 `c5586b7445cdacc5a08162a4e324d7ec05beea796f730fe5a330f8f79d8a8d01`.

Это **persisted scanner state**, не просто ответ `/api/results`: `version=1`, `seen[226]`, `outbox[124]`, `results[226]`. Config отсутствует. Ключи с token/proxy/password/secret/credential/authorization/chatId/apiKey/cookie не найдены; дополнительные pattern scans не нашли authenticated URLs любого scheme, Telegram/GitHub tokens, JWT или email. Это ограниченная автоматическая проверка, не гарантия отсутствия любого возможного секрета. Тексты outbox не выводились и в документацию не копируются.

`results` содержит symbol,timeframe,side,stage,pivotTime/pivotPrice,structureId,anchors,invalidPrice,detectedAt,observedAt,lastSeenAt,candleCloseAt,active,Fib fields,key. Anchors — только time/price/kind, **не OHLC бара**. Времена epoch-ms с миллисекундами наблюдения. Outbox содержит delivery records; state=sent122/uncertain2. Это не trade ledger; не использовать доставку как fill.

Безопасный whitelist-итог: `STATE-SAFE-SUMMARY.json`. Это производный артефакт, не raw state и не новый источник market history.

## Сверка с BANKUSDT.txt

При UTC+3 все **226/226** строк однозначно сопоставлены по symbol/TF/stage/side/pivotTime/observedAt (UI до секунд); цены, Fib, distance и active совпали в пределах UI precision. Два исходных расхождения Fib-price объяснены выводом UI максимум 8 знаков после запятой, не разными сигналами.

Все226 keys уникальны, совпадают со структурой полей; `seen` совпадает с множеством results keys. Все structureId согласуются с anchor times/direction/stage. Все pivotTime/price равны третьей опоре. Длины anchors:180×3,46×5. `observedAt≥detectedAt+TF`, `lastSeenAt≥observedAt` во всех записях. candleCloseAt TF-aligned; это **не доказательство** реальной availability каждого бара или корректного server offset.

Теперь точно известны UTC-диапазоны: p2 07.12 00:00 —15.12 08:15; first server observation 14.12 17:46:42.536 —15.12 10:00:59.289. Timezone ambiguity снята, точный local/exchange clock offset всё ещё отсутствует.

### BANK: различие identity установлено

Обе записи p2 `1797298200000` =15.12.2026 01:30UTC (04:30Москва), LONG15m stage5,0.00971. Первые четыре anchor times одинаковы; **пятая опора разная**:

| BANK запись | Пятый anchor UTC | detectedAt UTC (открытие бара) | observedAt UTC |
|---|---|---|---|
| Архив | 15.12 04:45 | 15.12 05:30 | 15.12 06:30:23.956 |
| Актуально | 15.12 08:30 | 15.12 09:15 | 15.12 09:30:21.676 |

Это две разные engine identities, а не дубликат одного key. Но они разделяют четыре опоры: **не независимые сделки/наблюдения**. Stage5 остаётся диагностикой, не stage3 entry.

## Заранее выбранный stage3 correctness event

Правило выбора до загрузки price paths/returns: stage3-only, сортировка **observedAt по возрастанию**, tie-break symbol,timeframe,structureId лексикографически. Из180 кандидатов первый уникален по observedAt. Не использованы status, Fib-ratio/distance, delivery, будущие цены или P&L. Это выбор одного диагностического события из сохранённого списка, **не репрезентативная market sample**. Исходный список уже conditioned на legacy full-match и server retention.

Выбран **XRPUSDT,2h,SHORT**, structureId `3:-1:1797134400000:1797177600000:1797213600000`:

| Опора/clock | Epoch-ms | UTC |
|---|---:|---|
| p0 high0.7951 |1797134400000|13.12 04:00|
| p1 low0.7783 |1797177600000|13.12 16:00|
| p2 high0.7933 |1797213600000|14.12 02:00|
| detectedAt (bar open) |1797235200000|14.12 08:00|
| Теоретический t0 (3rd right bar close) |1797242400000|14.12 10:00|
| observedAt |1797270402536|14.12 17:46:42.536|
| snapshot candleCloseAt |1797264000000|14.12 16:00|

В v0.1 разрешённые decision closes:10:00,12:00,14:00UTC, затем delay≤60s и safety. Фактическое первое серверное наблюдение — на **3h46m42.536s позже последнего разрешённого close**. Поэтому именно из этой observation нельзя делать своевременный ENTRY_READY, тем более fill по p2. Отсутствие выбранного key в outbox согласуется с недоставленным/историческим наблюдением, но **не доказывает startup-причину**. Чтобы объяснить историческое возникновение структуры и window, нужны свечи. Не менять выбранное событие на «красивый проход»: корректный отказ/пропуск — допустимый результат causality pilot.

## Что теперь возможно / чего всё ещё нет

**Да:** достаточно epoch/identity/anchors для фиксации одного causality pilot и сопоставления его с исходной таблицей. Уже можно проверить clock semantics и очевидно поздний server observation без lookahead. Это не доказанный результат прохождения остальных правил.

**Нет:** недостаточно для полного v0.1 решения и исполнения. Отсутствуют p1/p2 OHLC, непрерывный base prefix/ATR/Fib history до p2,200D1 closed HTF bars для2h,исторический tick/status/config snapshot,as-of funding calendar,exchange/local offset,quotes/receive timestamps. Видимая legacy Fib-сетка не заменяет frozen pre-p2 сетку. Нельзя использовать будущую Fib из observation или текущий tick как незаметную историческую истину.

### Следующий предлагаемый ограниченный шаг — требует разрешения

Для **этого же XRP события** получить только фиксированный base/HTF OHLC context и metadata provenance, с hashes/coverage manifest, без outcome/download широкого universe. Base: воспроизвести исходный fixed window2500 2h bars (включая ≥200 доp2), проверить полноту/формирование anchors; HTF:D1≥200 до decision. Сначала согласовать точный window/warmup seed, runtime version/settings whitelist и использование адаптера PR2. Исходного installed runtime снимка state не содержит; при неизвестных настройках это будет reconstruction under baseline defaults, не доказательство точного исходного run.

Проверить prefix invariance, t0/clock cutoff,frozen ATR/Fib,closed HTF и причины отказа; не менять engine/validator без отдельного scope. Полный price path после окна решений не нужен для первой проверки. Quote-based fill оставить NO_DATA, пока нет historical bid/ask+receive times или отдельно согласованной scenario-модели. Большой replay, подбор параметров, оценка прибыли и внешние записи не разрешены этим документом.
