# Предложение replay-плана для согласования

Опирается на AUDIT-RU.md и существующий v0.1; не заменяет его новой стратегией. Не разрешение реализации/полного replay.

## Принятое решение и один следующий вопрос

15.12.2026 Владимир принял: good = net P&L>0, bad = net P&L<0 при fixed SL/TP/8TF v0.1; primary — улучшение mean net R к baseline. Нулевые/NO_DATA/MISSED отдельно с coverage. Это принятие меток и метрики, не actual fees/account risk или свидетельство эффективности. Источник сохранён в локальном реестре решений.

**Следующий вопрос:** какой timezone браузера у текстового экспорта, либо можно предоставить обезличенный `/api/results` JSON с epoch-ms, anchors/structureId и config whitelist без секретов? Для первого stage3 correctness event предпочтителен JSON; BANK в таблице — только stage5 диагностика.

Формула R предлагается как fixed ex-ante `entryMetrics.netLoss` из PR2 на принятой fill quote: `E0=Q×(1+d×s)`, `Xs=S×(1−d×s)`, `F=n×0.001×E0`, `R_denom=d×(E0−Xs)+0.0006×(E0+Xs)+F`; s=0.0005, Q=ask LONG/bid SHORT. Фиксируется до исхода, не пересчитывается по actual stop loss. net R = исполненный P&L минус обе fees и actual signed funding, делённый на R_denom. Reserve не списывается дважды. Точный контракт, as-of funding schedule и ограничения — в §6 аудита. Это ещё предложение к заморозке, не новая оптимизация.

## Текущий результат coverage и граница pilot

Ограниченные публичные BANK API-пробы успешны: 2 исторических 15m бара; одна D1 страница 200 баров 29.05–14.12.2026; 2 funding records; текущие L1/metadata. Trade-directory перечисляет 586 файлов 08.05.2025–14.12.2026, но CSV не проверены. Остальные 93 символа, historical bid/ask/receive times, полный funding/mark/calendar, historical metadata и as-of universe не подтверждены. Текущий funding interval нельзя распространять на историю; Bybit допускает его динамическое изменение и неопределённость settlement при входе/выходе ±5s.

После timezone/epoch export ближайший pilot — один заранее выбранный stage3 event и ограниченный base/HTF/D1 контекст, только clocks/as-of/causality/funnel; не P&L estimate. Исторический fill пока NO_DATA. Нужны thin data adapter, manifest/ledger, explicit schedule/metadata contracts; переиспользовать PR2. Большой replay и grid search не одобрены. Малые пробы не являются pilot result.

## Этапы и gates

### 0. Зафиксировать контракт и данные — без перебора стратегий

- Не спрашивать заново уже принятый stage3-only/stage5-diagnostics. Сохранить v0.1 как фиксированную стартовую гипотезу, не оптимизировать пороги по данному списку.
- Зафиксировать baseline ZIP/hash, актуальный PR2 SHA и runtime config без секретов. При несовпадении установленной версии — явно разделить выборки, не подменять baseline.
- Для привязки старого экспорта нужны timezone либо предпочтительно обезличенный JSON `/api/results` с epoch-ms, structureId/anchors и безопасный config whitelist. Не запрашивать/публиковать сырой `data/config.json`, proxy/token/chat identifiers.
- Ограниченный coverage audit разрешён и выполнен; дальнейший объём загрузки фиксировать отдельно. Дополнить coverage manifest: base OHLCV/HTF/D1, bid/ask/last с exchange+receive timestamps, funding history/schedule, tick/lot/minNotional, tradable/as-of universe, outages/listings/delistings.
- Если quotes/as-of universe недоступны: либо ограниченный OHLC research с явно сценарным spread/slippage, без утверждения исполнимости/всей top100; либо prospective frozen shadow collection после отдельного разрешения. Не подменять неизвестные параметры «типичными» фактами.

### 1. Небольшой correctness pilot, не большой backtest

- Переиспользовать существующие timeline/lifecycle/pricing/replay/report из PR2. Не писать второй engine/parser/replay.
- Несколько заранее выбранных потоков, обе стороны, base+HTF, с разбором каждого события. Проверить prefix invariance, warmup/window, delayed pivots, frozen Fib, HTF cutoff и local/exchange clocks.
- Воспроизвести baseline как старые full-match алерты с S1/S2 suppression и дедупом; отдельно все raw stage3 до старого tolerance — это **разные event populations**, их надо хранить, а не выдавать новую зону за простой фильтр старого списка.
- Показать funnel: raw structures→доступные данные→eligible→READY→filled/MISSED→closed; причины каждого отказа. Сверить отсутствие входов по p2, будущим HTF/Fib и отбора удобного fill tick.
- До nondefault cost stress — узкое отдельное согласование cost-aware validator/consistent pricing, затем unit+E2E. Не проводить «stress» только заменой fee в отчёте.

### 2. Полное исследование только после pilot review и одобрения

- После coverage audit зафиксировать календарные train/validation/holdout 60/20/20 **до** просмотра returns; известные 14–15 декабря — development. 200 D1 warmup bars могут требовать существенно более ранней истории. Если её нет — NO_DATA, не сократить молча.
- Временной purge/embargo не меньше max horizon и фактического перекрытия меток/позиций; walk-forward только development. Журналировать все варианты/попытки. Один финальный holdout после freeze.
- Baseline stage3: первое legacy full-match, те же execution latency, SL/TP/timeout/costs/data-quality и одинаковая нормировка риска, но без новых zone/reaction/HTF/netRR. Отдельно доля legacy сигналов, не переводимых в исполнимый trade.
- Малое число заранее заявленных абляций: pre-touch Fib/ATR; freshness/distance; reaction; closed HTF; netRR; full v0.1. Не обещать найти «лучший» параметр перебором сотен комбинаций. Новая логика сохраняет исходный suppression/stage5 priority.
- Per-TF/side отдельно. Stage5 только отдельная диагностика возраста/пути, без фиктивных сделок. Полный список raw stage3 покрывает и сигналы, которых нет в экспортированной таблице.

### 3. Отчёт и отложенная проверка

- Primary: средняя net R и её разность с baseline, 95% time-block/bootstrap interval с учётом коррелированных символов, независимые события/coverage. Также PF, distribution, net USDT per unit, MAE/MFE, серии, drawdown в R/exposure. Без согласованного account risk не рисовать процентную доходность/просадку счёта.
- Общий эффект полных правил на общей event population и диагностическое paired сравнение matched events показывать отдельно: фильтрация меняет состав выборки. Не делать причинный вывод из одного win rate отобранных сделок.
- Costs sensitivity: фактический доступный тариф + фиксированный v0.1 сценарий; 2x fees/slippage, adverse funding/latency после cost-aware исправления. Спред уже в bid/ask, не списывать повторно. Неизвестные данные остаются пропусками.
- Для заявления об улучшении нужны положительная holdout expectancy, устойчивый прирост к baseline и явно показанная просадка/coverage; если CI разности пересекает 0 — недостаточно доказательств. Универсальное достаточное N заранее не обещать.
- Затем неизменный paper/shadow на новых данных с котировками после отдельного разрешения. Если параметры меняются после holdout — новый untouched период. Реальные сделки не входят.

## Минимальные артефакты будущего воспроизводимого опыта

`contract.json` (метки/primary metric приняты; точный R/data/execution contract ещё заморозить), source SHA/strategy version, data coverage+hash manifest, split dates, append-only as-of event ledger, reject reason counts, trade ledger с fills/costs/funding/R, run config/seed/commands, ablation+stress table, limitations и next-session handoff. Сырые тяжёлые данные — внешнее разрешённое хранилище с hash/manifest, не обязательная загрузка в GitHub. Секретов/доставочных идентификаторов в артефактах нет.

