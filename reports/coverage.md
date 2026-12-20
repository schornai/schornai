# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        17172/18120 |   94.76% |
| statements |        18288/19508 |   93.74% |
| functions  |          4724/5148 |   91.76% |
| branches   |        13803/15247 |   90.52% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace                   | Abgedeckt / gesamt | Coverage |
| --------------------------- | -----------------: | -------: |
| apps/admin-mac              |            136/140 |   97.14% |
| apps/cli                    |              22/23 |   95.65% |
| apps/realtime               |          1009/1040 |   97.02% |
| apps/transcriber-mac        |            120/121 |   99.17% |
| apps/web                    |          7664/8311 |   92.22% |
| packages/database           |          3245/3343 |   97.07% |
| packages/markdown-changelog |              92/92 |  100.00% |
| packages/realtime           |          2393/2477 |   96.61% |
| packages/service            |          1230/1279 |   96.17% |
| packages/ui                 |            619/638 |   97.02% |
| packages/utils              |            132/132 |  100.00% |
| packages/xrag               |            510/524 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1311 Quelldateien im Umfang; 76 Package-Dateien ohne eingehenden Produktionsimport; 108 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
