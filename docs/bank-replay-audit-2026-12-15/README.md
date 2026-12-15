# BANK / scanner offline replay: audit and next-step contract

15.12.2026. Документация ограниченного аудита; не backtest, не валидированная стратегия и не разрешение на сделки.

- [Аудит исходников, фиксированного v0.1 и coverage](AUDIT-RU.md).
- [План и gates следующего исследования](REPLAY-PLAN-RU.md).
- Baseline main на момент проверки: `f5aa8229ed73793ee09a42b6b6fdb6c51e3b2d8f`.
- Актуальный инженерный checkpoint: [draft PR2](https://github.com/Vladimir7193/-/pull/2), проверенный head `c0dc057402abc3cd4d0ff4b748a5b2da362815c4`; не merged/release. Не продолжать старый main WIP как последнюю версию.

Принято пользователем 15.12.2026: good/bad по знаку net P&L при fixed SL/TP/8TF v0.1; primary — улучшение mean net R к baseline; нули/NO_DATA/MISSED отдельно. Это не утверждение фактических fees/risk. Точная нормировка R предлагается в аудите, до просмотра returns.

Экспорт содержит 226 строк / 94 инструмента, BANK — только две stage5 строки. OHLC/котировок для сделок в тексте нет. Ограниченные публичные BANK samples подтверждают доступность небольших OHLC/funding фрагментов и текущих metadata/L1, но не historical quotes/as-of universe/полное покрытие. Ближайший шаг — timezone/безопасный epoch JSON и один data/causality correctness event; не большой replay, grid search или доходность. Stage3-only/stage5-diagnostics сохраняются.

В этих трёх документах нет credentials/proxy, сырых config/экспортов или тяжёлых данных. Авторские synthetic PASS из checkpoint не перезапускались и не являются рыночной валидацией.

## С чего продолжить следующую сессию

1. Прочитать этот checkpoint и PR2 stage1 REPORT/CONTINUE; source head `c0dc057402abc3cd4d0ff4b748a5b2da362815c4`, не старый main WIP.
2. Получить timezone экспорта либо обезличенный epoch-ms JSON с anchors/structureId; без proxy/tokens/raw config.
3. Зафиксировать data/execution contract: точная R пока proposal, actual fees неизвестны; historical bid/ask/receive times не подтверждены.
4. После устранения blockers — один заранее выбранный stage3 data/causality correctness pilot на ограниченном base/HTF/D1 контексте, переиспользуя PR2. Не большой replay/grid search; результатов доходности нет.
5. Проверить coverage и результаты pilot до отдельного разрешения полного исследования. Никаких live/сделок/merge PR1 или PR2.
