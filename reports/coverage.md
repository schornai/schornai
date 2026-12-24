# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        20409/21388 |   95.42% |
| statements |        21958/23299 |   94.24% |
| functions  |          5451/5897 |   92.43% |
| branches   |        17428/19111 |   91.19% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace            | Abgedeckt / gesamt | Coverage |
| -------------------- | -----------------: | -------: |
| apps/admin-mac       |            136/140 |   97.14% |
| apps/cli             |              22/23 |   95.65% |
| apps/realtime        |          1090/1128 |   96.63% |
| apps/transcriber-mac |            120/121 |   99.17% |
| apps/web             |         9634/10302 |   93.52% |
| packages/database    |          4269/4379 |   97.49% |
| packages/realtime    |          2621/2696 |   97.22% |
| packages/service     |          1230/1279 |   96.17% |
| packages/ui          |            623/642 |   97.04% |
| packages/utils       |            153/153 |  100.00% |
| packages/xrag        |            511/525 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1395 Quelldateien im Umfang; 34 Package-Dateien ohne eingehenden Produktionsimport; 54 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
