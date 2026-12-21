# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        19486/20464 |   95.22% |
| statements |        20888/22211 |   94.04% |
| functions  |          5234/5675 |   92.22% |
| branches   |        16176/17809 |   90.83% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace            | Abgedeckt / gesamt | Coverage |
| -------------------- | -----------------: | -------: |
| apps/admin-mac       |            136/140 |   97.14% |
| apps/cli             |              22/23 |   95.65% |
| apps/realtime        |          1054/1092 |   96.52% |
| apps/transcriber-mac |            120/121 |   99.17% |
| apps/web             |          9235/9901 |   93.27% |
| packages/database    |          3888/3997 |   97.27% |
| packages/realtime    |          2518/2595 |   97.03% |
| packages/service     |          1230/1279 |   96.17% |
| packages/ui          |            623/642 |   97.04% |
| packages/utils       |            149/149 |  100.00% |
| packages/xrag        |            511/525 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1376 Quelldateien im Umfang; 34 Package-Dateien ohne eingehenden Produktionsimport; 54 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
