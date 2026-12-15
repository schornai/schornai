# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        16038/16972 |   94.49% |
| statements |        17015/18212 |   93.42% |
| functions  |          4306/4719 |   91.24% |
| branches   |        12615/13961 |   90.35% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace                   | Abgedeckt / gesamt | Coverage |
| --------------------------- | -----------------: | -------: |
| apps/admin-mac              |            136/140 |   97.14% |
| apps/cli                    |              22/23 |   95.65% |
| apps/realtime               |            933/964 |   96.78% |
| apps/transcriber-mac        |            120/121 |   99.17% |
| apps/web                    |          6972/7604 |   91.69% |
| packages/database           |          2954/3051 |   96.82% |
| packages/markdown-changelog |              92/92 |  100.00% |
| packages/realtime           |          2319/2404 |   96.46% |
| packages/service            |          1230/1279 |   96.17% |
| packages/ui                 |            618/638 |   96.87% |
| packages/utils              |            132/132 |  100.00% |
| packages/xrag               |            510/524 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1238 Quelldateien im Umfang; 76 Package-Dateien ohne eingehenden Produktionsimport; 108 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
