# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        15971/16901 |   94.49% |
| statements |        16950/18143 |   93.42% |
| functions  |          4281/4701 |   91.06% |
| branches   |        12522/13848 |   90.42% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace                   | Abgedeckt / gesamt | Coverage |
| --------------------------- | -----------------: | -------: |
| apps/admin-mac              |            136/140 |   97.14% |
| apps/cli                    |              22/23 |   95.65% |
| apps/realtime               |            911/942 |   96.71% |
| apps/transcriber-mac        |            162/164 |   98.78% |
| apps/web                    |          6961/7596 |   91.64% |
| packages/database           |          2998/3096 |   96.83% |
| packages/markdown-changelog |              92/92 |  100.00% |
| packages/realtime           |          2212/2288 |   96.68% |
| packages/service            |          1230/1279 |   96.17% |
| packages/ui                 |            605/625 |   96.80% |
| packages/utils              |            132/132 |  100.00% |
| packages/xrag               |            510/524 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1294 Quelldateien im Umfang; 81 Package-Dateien ohne eingehenden Produktionsimport; 113 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
