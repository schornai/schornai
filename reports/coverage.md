# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        20993/21974 |   95.53% |
| statements |        22604/23952 |   94.37% |
| functions  |          5551/6000 |   92.51% |
| branches   |        18066/19776 |   91.35% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace            | Abgedeckt / gesamt | Coverage |
| -------------------- | -----------------: | -------: |
| apps/admin-mac       |            136/140 |   97.14% |
| apps/cli             |              22/23 |   95.65% |
| apps/realtime        |          1070/1108 |   96.57% |
| apps/transcriber-mac |            120/121 |   99.17% |
| apps/web             |         9732/10399 |   93.59% |
| packages/database    |          4352/4463 |   97.51% |
| packages/realtime    |          2796/2870 |   97.42% |
| packages/service     |          1459/1512 |   96.49% |
| packages/ui          |            623/642 |   97.04% |
| packages/utils       |            164/164 |  100.00% |
| packages/xrag        |            519/532 |   97.56% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1414 Quelldateien im Umfang; 34 Package-Dateien ohne eingehenden Produktionsimport; 54 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
