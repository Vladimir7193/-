# Executed checks — 2026-12-15

Environment: Linux, Node v26.12.1, npm dependencies installed by lockfile with --ignore-scripts. Final `npm test`:17 tests,17pass,0fail. Full output tests-final.txt.

Covered: normalized trades/schema, conflict duplicates, incomplete initial bucket discard, exact trade-derived15s OHLC, REST overlap gap, repeated snapshot idempotence, UTC7m completeness, CCI20 flat/unknown, mirrored causal LONG/SHORT S1, future-mutation prefix, automatic preliminary candidate without manual import, gap state/history, hash-chain/lock/restart, torn tail fail-closed without mutation, scanner restart output reproduction, symbol config, ephemeral loopback server Host/Origin protection/static ready UI, separate archive reconstruction.

An initial security test used fetch Host override (Node fetch did not transmit that header): test was corrected to use native http.get with explicit Host, then passed. No production Host check weakened.

Real-data bounded test: public Bybit HYPEUSDT2026-12-14.csv.gz, first10000trades only (uncompressed10001lines including header),1239123bytes; SHA2561953987c55e30fcb2c715a9ca30f81214f0a4b2742ab9d08752a3f03b7d67247. Source https://public.bybit.com/trading/HYPEUSDT/HYPEUSDT2026-12-14.csv.gz . First timestamp1797206400.1887; last1797209103.3416 (~45min). `replay.mjs` completed,10000trades,0signals; not a strategy validation, HTF/CCI warmup insufficient. Input is a bounded prefix, NOT a full daily archive. Public download HTTP200.

Live API probe https://api.bybit.com/v5/market/recent-trade?category=linear&symbol=HYPEUSDT&limit=5 returned HTTP403 in environment. Live end-to-end BLOCKED, no user proxy used. No trading requests exist.

NOT TESTED: Windows .bat/PowerShell execution, portable Node/bootstrap/npm on Windows, Windows browser opening, Node22 runtime, visual browser UI interaction, real live reconnect against Bybit, large/day-long endurance, OS power-loss/fault injection, original Pine parity, profitable/early signal quality. Source launcher statically reused from baseline; no claim of Windows acceptance.

This ZIP is a release candidate with working offline-tested core, not a fully accepted turnkey release. Long-gap archive reconstruction remains separate from captured live state; no retroactive live signal or hidden splice.
