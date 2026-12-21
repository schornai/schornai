# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        18666/19653 |   94.97% |
| statements |        19965/21270 |   93.86% |
| functions  |          5082/5523 |   92.01% |
| branches   |        15383/16961 |   90.69% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace            | Abgedeckt / gesamt | Coverage |
| -------------------- | -----------------: | -------: |
| apps/admin-mac       |            136/140 |   97.14% |
| apps/cli             |              22/23 |   95.65% |
| apps/realtime        |          1053/1091 |   96.52% |
| apps/transcriber-mac |            120/121 |   99.17% |
| apps/web             |          8491/9163 |   92.67% |
| packages/database    |          3875/3985 |   97.24% |
| packages/realtime    |          2463/2542 |   96.89% |
| packages/service     |          1230/1279 |   96.17% |
| packages/ui          |            623/642 |   97.04% |
| packages/utils       |            142/142 |  100.00% |
| packages/xrag        |            511/525 |   97.33% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1357 Quelldateien im Umfang; 74 Package-Dateien ohne eingehenden Produktionsimport; 106 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
