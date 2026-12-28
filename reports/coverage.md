# Coverage-Ergebnis

Erzeugt mit `npm run test:coverage` und `node scripts/test-report.mjs`.

## JavaScript / TypeScript gesamt

| Metrik     | Abgedeckt / gesamt | Coverage |
| ---------- | -----------------: | -------: |
| lines      |        21902/22897 |   95.65% |
| statements |        23611/24988 |   94.48% |
| functions  |          5836/6288 |   92.81% |
| branches   |        19197/20979 |    91.5% |

Python-Transcriber: **100.00%** kombinierte Zeilen-/Zweigabdeckung.

## Zeilen pro Workspace

Die Zeilen-Grenze von 90% gilt zusätzlich für jeden Workspace. Statements, Funktionen und Zweige werden global geprüft.

| Workspace            | Abgedeckt / gesamt | Coverage |
| -------------------- | -----------------: | -------: |
| apps/admin-mac       |            136/140 |   97.14% |
| apps/cli             |              22/23 |   95.65% |
| apps/realtime        |          1070/1108 |   96.57% |
| apps/transcriber-mac |            120/121 |   99.17% |
| apps/web             |        10436/11113 |   93.91% |
| packages/database    |          4569/4679 |   97.65% |
| packages/realtime    |          2816/2890 |   97.44% |
| packages/service     |          1425/1483 |   96.09% |
| packages/ui          |            623/642 |   97.04% |
| packages/utils       |            166/166 |  100.00% |
| packages/xrag        |            519/532 |   97.56% |

Proxy und Tika haben Konfigurationstests, aber keine instrumentierbaren JavaScript-Anweisungen.

Importanalyse: 1442 Quelldateien im Umfang; 34 Package-Dateien ohne eingehenden Produktionsimport; 54 Package-Dateien außerhalb des App-Graphen.

Die Liste ist in [unused-package-files.md](unused-package-files.md) dokumentiert. Externe Dienste sind an ihren Schnittstellen ersetzt; der Realtime-Persistenztest verwendet einen lokalen WebSocket-Server.
