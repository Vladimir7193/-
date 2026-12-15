# XRP Fib/ATR availability checkpoint

Локальный узкий patch, **не release**, 15.12.2026. [Отчёт и следующий шаг](REPORT-RU.md).

- Согласован единый `closeAt+2500<=p2.open` prefix для Fib/ATR/warmup.
- 272/272 baseline и297/297 patched pure tests PASS в OS network namespace.
- **Точный XRP replay BLOCKED:** требуется прежний base-bars.json с SHA256 из отчёта. Прежний OUTSIDE_PRETOUCH_ZONE не переписан. Никаких entry/fill/P&L.
- No live, network acquisition, proxy, deps install, production server, trading, merge.

## Воспроизвести
Скачать exact PR2 stage1 ZIP:
https://github.com/Vladimir7193/-/blob/c0dc057402abc3cd4d0ff4b748a5b2da362815c4/checkpoints/entry-v0.1-2026-12-15-stage1/scanner-v0.1-stage1-tests.zip

Из этой папки на Linux с Node и доступными user/net namespaces:

```sh
python3 checks/reproduce.py /absolute/path/scanner-v0.1-stage1-tests.zip
```

Runner проверяет SHA256, распаковывает неизменный baseline в temporary directory, накладывает ровно3 supplied source files, прогоняет baseline и patched pure suites штатным OS-isolated runner и сверяет отсутствие мутаций исходников. Установки dependencies нет. Выход по умолчанию `checks/reproduced/`; зафиксированный фактический запуск находится в `checks/verified/`. Прежние тесты кроме research-structure.test.mjs не изменены. Unified patch — `availability.patch`, source files — `source/`.

Когда найден **именно прежний** base-bars.json:

```sh
python3 checks/reproduce.py /absolute/path/scanner-v0.1-stage1-tests.zip --base-bars /absolute/path/base-bars.json
```

Optional path откажет при другом input hash; на exact data проверяет frozen identity и prefix invariance на10/12/14UTC, сохраняет before/after context, не вычисляет сделок. **В этой сессии optional market path не запускался из-за отсутствия файла**; syntax проверен. D1/HTF намеренно не пересчитываются, их нельзя вывести из этого runner.

## Продолжение
1. Не подменять исходные бары candles.zip или свежей загрузкой. Сначала получить missing exact file.
2. Проверить publication-manifest и источник ZIP; исполнить optional replay; независимо сопоставить старый trace, если он будет найден.
3. Сохранить честную before/after таблицу; при изменении зоны не превращать context в доходность/«хорошую сделку».
4. Не менять параметры/другие clocks/стратегию/ширину зоны; остальные задачи — отдельное решение.
5. Любая публикация в GitHub — только после preview/approval конкретного набора файлов. Не менять/merge PR1/PR2/PR3 и не выкатывать production автоматически.

В пакете нет raw state/outbox, configs, secrets и market downloads. Actual runtime/settings/feed availability неизвестны.
