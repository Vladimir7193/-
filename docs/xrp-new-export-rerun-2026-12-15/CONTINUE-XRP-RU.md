# Следующая сессия: XRP

1. Читать REPORT-XRP-RU.md и results/. Новый export не оригинал; не повторять поиск/скачивание свечей без необходимости.
2. Зафиксированный источник: PR4 head6490a2a697f2303191fe0e20e73cc76b7369cf11. Новые результаты: baseline и fixed OUTSIDE_PRETOUCH_ZONE на10/12/14 UTC, entry/PnL не рассчитывались; tests272/297 PASS.
3. Проверенный runnable путь — checks/reproduce-new.py, не production server. Никакой npm install/торговли для этой проверки не требуется. Fixed code — уже опубликованные в PR4 source files, новых изменений алгоритма нет.
4. Не подменять исторический evidence новым прогоном. Exact original replay всё ещё blocked по hash; даже совпавшие baseline-числа не отменяют blocker.
5. Не добавлять LTF/HYPE правила в XRP fix и не проводить поиск параметров/широкий backtest без отдельного согласования.
6. Готовность к live не установлена: server/mock не запущены, installed runtime/config/feed receipt/tick/quotes неизвестны. t0 scheduling вне patch scope.
7. GitHub publication — только после review/approval точного staged payload; не merge. Секреты/сырой config/outbox не включать.
