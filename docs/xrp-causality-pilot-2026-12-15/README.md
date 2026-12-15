# XRP 2h — causal correctness checkpoint

15.12.2026. Docs-only продолжение draft PR3 audit (8c98db5d8b497c2df23a75a72df73b17d2de52d6), source PR2 c0dc057402abc3cd4d0ff4b748a5b2da362815c4. Не backtest,не release,не live/trading и не profitability result.

1. STATE-AUDIT-RU.md: Владимир подтвердил Москва UTC+3; прежний checkpoint сообщал226/226 совпадений с text export (это не проверка нового231-record snapshot). Полные structure identities доступны; BANK — две связанные stage5 identity. До price data выбран первый stage3 observedAt: XRPUSDT2h SHORT.
2. XRP-PILOT-RU.md: ограниченные2500base+200D1 bars; prefix invariance на10/12/14UTC; выбранная структура воспроизвелась, но context OUTSIDE_PRETOUCH_ZONE во всех3точках. No READY/fill/P&L. Позднее server observation не является своевременным входом.

Открыт boundary contract: high Fib подтверждён ровно p2.open, а код допускает ≤; строгий pre-open+safety availability не доказан. Installed runtime/tick/offset неизвестны; defaults/fallback — scenario assumptions. Не менять cutoff/логику,не расширять replay,не искать прибыльные события без отдельного решения.

Next session: сначала review trace и boundary/runtime provenance; затем согласовать только необходимый следующий scope. Исторические bid/ask/receive timestamps,funding и fills не установлены. Отказ одного события не доказывает преимущество стратегии и не задаёт good/bad trade label.

Data/source hashes и методы приведены в pilot; raw state,outbox,proxy,market data,ZIP и код сюда не включены. Локальные воспроизводимые артефакты сохранены агентом отдельно. GitHub сохранение не означает merge/release или разрешение дальнейшего исследования.


## Продолжение: boundary и actual-run provenance

[HANDOFF-RU.md](HANDOFF-RU.md) — docs-only read-only checkpoint: конфликт nominal close≤p2.open и safety2500ms для **Fib и ATR**, предложение контракта только на отдельное одобрение, defaults≠actual-run settings, отсутствующий архив прежнего XRP pilot. Прежний OUTSIDE_PRETOUCH_ZONE не пересчитан заново. [Synthetic checks и воспроизведение](HANDOFF-RU.md#воспроизводимые-артефакты-этого-checkpoint): 7/7 существующих structure tests PASS, production-код не изменён. Никаких XRP replacement downloads, P&L, expanded replay или release.

## Новый private state:231 results
[STATE-SUPPLEMENT-RU.md](STATE-SUPPLEMENT-RU.md) — независимая безопасная проверка fixed XRP identity/anchors и единственного earliest stage3. Конфиг, OHLC, historical tick/clock не восстановлены; исходный trace replay по-прежнему заблокирован. Raw state/outbox не опубликованы. [Offline verifier](checks/audit-state.py) и [allowlisted result](checks/state-result.json).
