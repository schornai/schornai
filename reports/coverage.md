# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        16158/17090 |   94.54% |
| statements |        17149/18344 |   93.48% |
| functions  |          4356/4766 |   91.39% |
| branches   |        12755/14109 |    90.4% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace                   | Abgedeckt / gesamt | Coverage |
| --------------------------- | -----------------: | -------: |
| apps/admin-mac              |            136/140 |   97.14% |
| apps/cli                    |              22/23 |   95.65% |
| apps/realtime               |            933/964 |   96.78% |
| apps/transcriber-mac        |            120/121 |   99.17% |
| apps/web                    |          7062/7692 |   91.81% |
| packages/database           |          2979/3076 |   96.85% |
| packages/markdown-changelog |              92/92 |  100.00% |
| packages/realtime           |          2324/2409 |   96.47% |
| packages/service            |          1230/1279 |   96.17% |
| packages/ui                 |            618/638 |   96.87% |
| packages/utils              |            132/132 |  100.00% |
| packages/xrag               |            510/524 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1242 Quelldateien im Umfang; 76 Package-Dateien ohne eingehenden Produktionsimport; 108 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
