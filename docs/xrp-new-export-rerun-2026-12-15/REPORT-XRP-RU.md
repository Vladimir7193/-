# XRP: парный повтор на новом экспорте — 15.12.2026

**Исследовательский checkpoint, не release и не проверка прибыльности.** На одном и том же новом наборе свечей прежняя и исправленная логика отклонили выбранную XRP2h SHORT структуру: `OUTSIDE_PRETOUCH_ZONE` на closes 14.12.2026 10:00/12:00/14:00 UTC. READY, entry, fill и доходность **не рассчитывались**. Сделок, настройки параметров и широкого бэктеста не было.

## 1. Источники и данные

PR #4, ветка `checkpoint/xrp-availability-2026-12-15`, неизменяемый источник `6490a2a697f2303191fe0e20e73cc76b7369cf11`. Baseline — stage1 ZIP из PR2 commit `c0dc057402abc3cd4d0ff4b748a5b2da362815c4`, SHA256 `72a1f84ee3598aafa1dd386233facf1fe23b448e936b38ab5c581d1746e863d5`. Fixed — та же baseline + ровно три файла PR4 `source/`: research-structure.mjs, research-structure.test.mjs, research-availability.test.mjs. Production engine/настройки не менялись.

Сохранённые в PR4 `retrieval/` файлы проверены заново, без обращения к бирже:
- Base: 2500×2h, открытия 20.05.2026 06:00 — 14.12.2026 12:00 UTC; последний nominal close 14:00 UTC. SHA256 `fb47e7a360e27896c97c3e60184a4cf81a490407e70ad6ba274632c6c1984bbf`.
- D1: 200 баров, открытия 28.05 — 13.12.2026; последний close 14.12 00:00 UTC. SHA256 `f5545e5f32815838d08136261c929b61f5699b30165b5e901c599ecf8c9e0f9f`.
- Проверены точные count/bounds, все hashes из retrieval-status, retCode0, symbol/category, порядок raw-страниц, нормализация 6 полей raw→bars, конечность OHLCV, положительные цены/неотрицательный объём, OHLC consistency, UTC alignment, непрерывность без gaps/duplicates.

Это **НОВЫЙ ЭКСПОРТ, НЕ ВОССТАНОВЛЕННЫЙ ОРИГИНАЛ**. Оригинальный base SHA256 `a40acc13eeda0290aed199196e309dbdec50699d01bf6e99928d799db38340d8` не совпадает. Совпадение вычисленных baseline-чисел с прежним отчётом не доказывает идентичности свечей или байтов. Hash raw response не является подписью биржи и не подтверждает историческое время доставки.

Данные пригодны для узкого парного Fib/ATR/zone повтора. D1 валидирован, но **не потребляется** данным narrow freezeContext rerun; нового HTF pass не заявляем.

## 2. Что именно сравнили

Identity `3:-1:1797134400000:1797177600000:1797213600000`, p0 high .7951/13.12 04:00, p1 low .7783/13.12 16:00, p2 high .7933/14.12 02:00 UTC. В обеих версиях raw identity и все anchors совпали на всех трёх closes.

Время второй вершины — **открытие свечи p2**, не внутрисвечный timestamp high. Единая fixed-модель для warmup, полной правой Fib-confirmation и ATR seed/updates: `nominalClose + 2500ms <= p2.open`. Nominal close = open+TF. Fixed prefix исключает закрывшийся ровно в p2.open бар; нет local-clock сдвига или предположения об actual receipt.

| Показатель | Baseline на новом экспорте | Fixed на том же новом экспорте |
|---|---:|---:|
| Eligible bars до p2 | 2494 | 2493 |
| ATR14 A | .0076790501415743935 | .007215900152464737 |
| ATR last nominal close UTC | 14.12 02:00 | 14.12 00:00 |
| ATR model available UTC | safety не применён | 14.12 00:00:02.500 |
| Fib high | .7951 / 13.12 04:00 | .834 / 09.12 14:00 |
| Fib low | .7737 / 12.12 22:00 | .7737 / 12.12 22:00 |
| Ближайший внутренний Fib ratio | .382 | .382 |
| L | .7869252 | .7967346000000001 |
| Zone half-width w | .0006313000000000013 | .0014431800304929474 |
| abs(p2−L) | .006374800000000014 | .0034346000000000654 |
| abs(p2−L)/w | 10.0978932362 | 2.3798832630 |
| На 10/12/14 UTC | OUTSIDE_PRETOUCH_ZONE | OUTSIDE_PRETOUCH_ZONE |

Новая high .7951 была подтверждена nominal close14.12 02:00 — safety-availability02:00:02.500 позже p2.open. Fixed корректно выбирает предыдущую допустимую high .834; её confirmation close10.12 12:00, availability12:00:02.500. Low confirmation close13.12 20:00, availability20:00:02.500.

Для каждого из трёх closes пересчитаны фиксированные префиксы 2498/2499/2500 баров и строго сопоставлены с frame полного timeline: PASS. Отдельная реконструкция eligible prefix совпала с ATR/Fib/confirmation полями; использованы те же чистые математические функции engine, это не независимая реализация формул. Raw output одинаков между версиями. Изменение зоны не означает улучшение входа: обе версии отказали.

## 3. Тесты и воспроизводимость

Независимый запуск сохранённого PR4 reproducer: **baseline272/272, fixed297/297 PASS**, включая25 новых availability cases. Дополнительно проверен новый portable `checks/reproduce-new.py`, который повторяет validation + обе pure suites + paired replay и проверяет отсутствие мутации исходников. Node26.12.1, Python3.15.1, Linux; syntax root .mjs PASS. Тесты и paired replay запускаются в Linux user/network namespace, без внешнего маршрута. Пакеты не устанавливались; server/mock suite **не запускался**, live server не запускался.

Новые файлы — только документация/checks/results; изменение PR4 patch не понадобилось. Полный runtime/новый релиз не упаковывали: это создало бы неверное ожидание готового торгового продукта. Запускаемое исследовательское воспроизведение предоставлено скриптами с фиксированными hashes.

Из корня checkout PR4 (Linux, Node>=22, Python3, доступен `unshare -Urn`):

```
python3 docs/xrp-new-export-rerun-2026-12-15/checks/reproduce-new.py \
  . /absolute/path/scanner-v0.1-stage1-tests.zip --output /tmp/xrp-new-results
```

Stage1 ZIP взять через GitHub connection по immutable PR2 commit/path выше. Никакой fetch/установки зависимостей runner не делает. Рыночные данные уже находятся в PR4 `docs/xrp-availability-fix-2026-12-15/retrieval/`; дубликатов в новом checkpoint нет. Результаты `execution-manifest.json`, `baseline.tap`, `fixed.tap`, `data-validation.json`, `new-export-before-after.json` сохраняют evidence.

## 4. Что остаётся неизвестным

- Историческое свидетельство сохраняется отдельно: структура воспроизвелась; сигнал вне допуска; entry/доходность не рассчитывались. Hash-identical original replay всё ещё BLOCKED.
- Installed runtime/config, historical tick/clock offset/receive times и своевременная доставка неизвестны. Tick1e−8 — shipped fallback scenario, не доказанный XRP market tick. Модель availability не доказывает фактическую доступность feed.
- `t0`/firstStructureAvailableAt — прежние nominal close semantics (10:00UTC), этот patch исправляет лишь pre-p2 Fib/ATR; production lifecycle/scheduling не сертифицированы.
- Фиксированное окно и 2498/2499-prefix не равны independently rolling2500 live-window.
- Quotes, fees tier, funding, slippage, fill, netRR и netP&L в данном повторе не проверялись; пропуски не заменялись нулями.
- Из одного отказа нельзя определить признаки «хороших/плохих входов», точность/прибыльность или полезность фильтра. Для этого нужен отдельно утверждённый протокол выборки/исходов и out-of-sample проверка. LTF/HYPE гипотезы не добавлялись в XRP.

**Итог:** причинный Fib/ATR-prefix исправлен и проверен в согласованном объёме; этот XRP остаётся вне зоны. Не объявлять scanner fully validated/live-ready.
