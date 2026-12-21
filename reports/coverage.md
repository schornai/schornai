# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        18532/19514 |   94.96% |
| statements |        19815/21111 |   93.86% |
| functions  |          5054/5494 |   91.99% |
| branches   |        15260/16825 |   90.69% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace            | Abgedeckt / gesamt | Coverage |
| -------------------- | -----------------: | -------: |
| apps/admin-mac       |            136/140 |   97.14% |
| apps/cli             |              22/23 |   95.65% |
| apps/realtime        |          1035/1073 |   96.46% |
| apps/transcriber-mac |            120/121 |   99.17% |
| apps/web             |          8438/9106 |   92.66% |
| packages/database    |          3814/3924 |   97.20% |
| packages/realtime    |          2465/2543 |   96.93% |
| packages/service     |          1230/1279 |   96.17% |
| packages/ui          |            619/638 |   97.02% |
| packages/utils       |            142/142 |  100.00% |
| packages/xrag        |            511/525 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1355 Quelldateien im Umfang; 74 Package-Dateien ohne eingehenden Produktionsimport; 106 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
