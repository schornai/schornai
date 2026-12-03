# December 2026

Zum Dezember-Release gehören das Setup für Apple-Silicon-Macs und die CLI
`schornai@0.6.0`. Web-App und Mac-Admin-App zeigen **December 2026**.

## Änderungen seit November

- Agenten können Sprachnachrichten mit dem zugeordneten Transkriptor verarbeiten. Im Chat lässt sich das Transkript öffnen. Die eingeklappte Schrittliste zeigt während der Antwort den aktuellen Werkzeugaufruf. [Chat bedienen](../de/agent/chat/index.md)
- Automationen starten Chats nach Zeitplan oder bei Dateiereignissen. Die Übersicht zeigt für zeitgesteuerte Automationen den nächsten Termin an. [Automationen einrichten](../de/app/automation.md)
- XRAG-Pakete können mehrere Objekte enthalten. Die App bereitet Importe und Exporte im Hintergrund vor. Bei der Verteilung an Maschinen kann der Service unterbrochene Downloads fortsetzen und prüft vor der Installation die Integrität. [XRAG-Pakete und Verteilung](../de/settings/xrag.md)

## Installation und Aktualisierung

Die CLI benötigt Node.js ab Version 24. Für eine Erstinstallation auf einem
Apple-Silicon-Mac wird zusätzlich OpenSSL benötigt. Nach der Bestätigung lädt
`npx schornai` das Setup über den öffentlichen Bootstrap-Endpunkt. Dieser liefert
ein Archiv für genau eine Plattform. Linux benötigt ein separat gebautes Setup.
Eine bestehende Installation lässt sich nach einer konsistenten Sicherung über
**Einstellungen → XRAG hochladen** aktualisieren. [Betriebsanleitung](../de/box-admin/index.md)

## Veröffentlichung

Der Release-Branch `release/december-2026` basiert auf `519018f6` von `main`.
Bei der Vorbereitung am 2. Dezember lieferten der öffentliche Setup-Endpunkt und
npm-`latest` noch das November-Setup und die CLI `0.5.0` aus. Der vollständige
manuelle Erstinstallationstest auf einem separaten Mac entfällt auf ausdrücklichen
Wunsch für diesen Release.
