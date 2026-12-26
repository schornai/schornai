# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        21057/22009 |   95.67% |
| statements |        22676/23992 |   94.51% |
| functions  |          5603/6036 |   92.82% |
| branches   |        18040/19736 |    91.4% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace            | Abgedeckt / gesamt | Coverage |
| -------------------- | -----------------: | -------: |
| apps/admin-mac       |            136/140 |   97.14% |
| apps/cli             |              22/23 |   95.65% |
| apps/realtime        |          1197/1234 |   97.00% |
| apps/transcriber-mac |            120/121 |   99.17% |
| apps/web             |         9899/10548 |   93.85% |
| packages/database    |          4391/4498 |   97.62% |
| packages/realtime    |          2722/2793 |   97.46% |
| packages/service     |          1283/1332 |   96.32% |
| packages/ui          |            623/642 |   97.04% |
| packages/utils       |            153/153 |  100.00% |
| packages/xrag        |            511/525 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1430 Quelldateien im Umfang; 34 Package-Dateien ohne eingehenden Produktionsimport; 54 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
