# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        18082/19037 |   94.98% |
| statements |        19282/20544 |   93.85% |
| functions  |          4933/5362 |   91.99% |
| branches   |        14708/16238 |   90.57% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace                   | Abgedeckt / gesamt | Coverage |
| --------------------------- | -----------------: | -------: |
| apps/admin-mac              |            136/140 |   97.14% |
| apps/cli                    |              22/23 |   95.65% |
| apps/realtime               |          1032/1070 |   96.45% |
| apps/transcriber-mac        |            120/121 |   99.17% |
| apps/web                    |          8031/8671 |   92.62% |
| packages/database           |          3709/3819 |   97.12% |
| packages/markdown-changelog |              92/92 |  100.00% |
| packages/realtime           |          2448/2527 |   96.87% |
| packages/service            |          1230/1279 |   96.17% |
| packages/ui                 |            619/638 |   97.02% |
| packages/utils              |            132/132 |  100.00% |
| packages/xrag               |            511/525 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1334 Quelldateien im Umfang; 76 Package-Dateien ohne eingehenden Produktionsimport; 108 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
