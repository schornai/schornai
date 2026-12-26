# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        20641/21613 |    95.5% |
| statements |        22219/23554 |   94.33% |
| functions  |          5499/5943 |   92.52% |
| branches   |        17583/19264 |   91.27% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace            | Abgedeckt / gesamt | Coverage |
| -------------------- | -----------------: | -------: |
| apps/admin-mac       |            136/140 |   97.14% |
| apps/cli             |              22/23 |   95.65% |
| apps/realtime        |          1089/1127 |   96.63% |
| apps/transcriber-mac |            120/121 |   99.17% |
| apps/web             |         9714/10380 |   93.58% |
| packages/database    |          4308/4417 |   97.53% |
| packages/realtime    |          2682/2753 |   97.42% |
| packages/service     |          1283/1332 |   96.32% |
| packages/ui          |            623/642 |   97.04% |
| packages/utils       |            153/153 |  100.00% |
| packages/xrag        |            511/525 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1407 Quelldateien im Umfang; 34 Package-Dateien ohne eingehenden Produktionsimport; 54 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
