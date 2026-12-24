# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        19639/20616 |   95.26% |
| statements |        21061/22386 |   94.08% |
| functions  |          5269/5710 |   92.27% |
| branches   |        16440/18078 |   90.93% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace            | Abgedeckt / gesamt | Coverage |
| -------------------- | -----------------: | -------: |
| apps/admin-mac       |            136/140 |   97.14% |
| apps/cli             |              22/23 |   95.65% |
| apps/realtime        |          1066/1104 |   96.56% |
| apps/transcriber-mac |            120/121 |   99.17% |
| apps/web             |          9287/9953 |   93.31% |
| packages/database    |          3959/4068 |   97.32% |
| packages/realtime    |          2532/2608 |   97.09% |
| packages/service     |          1230/1279 |   96.17% |
| packages/ui          |            623/642 |   97.04% |
| packages/utils       |            153/153 |  100.00% |
| packages/xrag        |            511/525 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1385 Quelldateien im Umfang; 34 Package-Dateien ohne eingehenden Produktionsimport; 54 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
