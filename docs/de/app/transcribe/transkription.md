---
title: "Transkripte prüfen, bearbeiten und exportieren"
description: "Aufnahmen abschnittsweise anhören, Texte korrigieren und als SRT herunterladen."
lang: de
meta:
  app_urls:
    [
      "/app/transcribe/[transcriberId]/[activityId]/files/[[...path]]",
      "/app/documents/[documentRepositoryId]/files/[[...path]]",
      "/agent/[agentId]/[activityId]/files/[[...path]]",
    ]
  required_role: "Lesen: Zugriff auf die Datei. Bearbeiten: Schreibrechte; bei gemeinsamen Ablagen mindestens Bearbeiter:in (editor)."
  role_scope: "Jeweiliger Dateispeicher"
  prerequisites: "Erfolgreich erzeugtes Transkript; für Wiedergabe eine erreichbare und vom Browser abspielbare Mediendatei."
  status: "verfügbar"
  last_verified: "2026-12-21"
  source_files:
    [
      "apps/web/app/_components/StorageFilePreview.tsx",
      "apps/web/app/_components/transcription/MediaPlayer.tsx",
      "apps/web/app/_components/transcription/StorageFilePreviewTranscription.tsx",
      "packages/realtime/src/platform/storageTools.ts",
      "apps/web/app/_components/transcription/TranscriptionSegmentEditor.tsx",
      "apps/web/app/_components/transcription/transcriptionText.ts",
      "apps/web/app/_actions/storageUpdateTranscriptionSegment.ts",
      "packages/database/src/storage/updateTranscriptionSegment.ts",
      "apps/web/lib/storageFileOperations.ts",
    ]
---

# Transkripte prüfen, bearbeiten und exportieren

Öffne eine erfolgreich transkribierte Datei und wähle **Transkription**. Du siehst den Text in zeitlich zugeordneten Abschnitten und einen Mediaplayer. Unter **Vorschau** kannst du die Aufnahme auch unabhängig vom Verarbeitungsstand abspielen. Diese Ansicht steht auch für Medien zur Verfügung, die in einem Chat oder einer Dokumentenablage verarbeitet wurden.

![Transkript mit mehreren Abschnitten, Zeitangaben, Wiedergabe und Prüfstand](../../assets/transkription.png)

## Anhören und prüfen

Starte die Wiedergabe am Player oder am gewünschten Abschnitt. Du kannst pausieren, zehn Sekunden vor- oder zurückspringen, die Position verändern und Wiedergabegeschwindigkeit sowie Lautstärke anpassen. Bei Video lässt sich das Bild ein- und ausblenden.

Die Übersicht nennt **Abschnitte**, **Wörter** und den Anteil **Geprüft**. **Geprüft** zählt die Abschnitte, die du mit **Speichern & als geprüft markieren** bestätigt hast. Höre insbesondere Namen, Zahlen und unklare Formulierungen nach, bevor du einen Abschnitt markierst.

## Einen Abschnitt korrigieren

Korrigiere das Transkript abschnittsweise. Für den gesamten Text gibt es keinen gemeinsamen Editor. So bleiben die Zeitmarken für den Untertitelexport zugeordnet.

1. Klicke am Abschnitt auf das Stiftsymbol.
2. Korrigiere den Text unter **Text des Abschnitts**.
3. Wähle **Speichern**, um die Änderung ohne Prüfmarkierung zu übernehmen, oder **Speichern & als geprüft markieren**.
4. Bearbeite anschließend den nächsten Abschnitt.

![Abschnittsbearbeitung mit Speichern, Prüfmarkierung und Originaltext](../../assets/transkript-bearbeiten.png)

**Abbrechen** verwirft die noch nicht gespeicherte Bearbeitung. **Originaltext wiederherstellen** lädt den ursprünglichen Abschnittstext in den Editor; erst anschließendes Speichern übernimmt diese Wiederherstellung. Eine Zeitmarken- oder Sprecherbearbeitung wird hier nicht angeboten.

## Speicherfehler und gleichzeitige Bearbeitung

Bei einem Speicherfehler bleibt der Entwurf erhalten. Versuche erneut zu speichern. Meldet die App, dass der Abschnitt inzwischen geändert wurde, **kopiere zuerst deinen Entwurf**, lade dann die Ansicht neu und gleiche ihn mit dem aktuellen Text ab. So überschreibst du keine zwischenzeitliche Änderung unbesehen.

Änderungen an unterschiedlichen Abschnitten werden nacheinander in den aktuellen
Dateistand übernommen. Ist die Datei gerade durch eine andere Verarbeitung oder
einen anderen Server gesperrt, wird der Speicherversuch abgelehnt. Warte auf den
Abschluss und versuche es erneut; dein Entwurf bleibt erhalten.

## Als Untertitel exportieren

1. Speichere oder verwirf jede laufende Abschnittsbearbeitung.
2. Wähle **Als SRT herunterladen** neben dem Dateinamen.
3. Verwende die heruntergeladene `.srt`-Datei in einer Anwendung, die dieses Untertitelformat unterstützt.

Der Export enthält den gespeicherten Text einschließlich Korrekturen und die vorhandenen Zeitmarken. Er ist nicht auf als geprüft markierte Abschnitte beschränkt. Leere Abschnitte oder Abschnitte ohne gültige Zeitspanne werden ausgelassen. Für die Weiterverarbeitung als Dokument lade über **Verarbeiteten Text herunterladen** den Text herunter und öffne ihn in deinem Textverarbeitungsprogramm.

Bei älteren Transkripten mit einer gespeicherten Korrektur des gesamten Texts erscheint die korrigierte Fassung schreibgeschützt. Für diese Fassung fehlen die Zuordnungen zu einzelnen Zeitmarken. Verwende **Verarbeiteten Text herunterladen**, um sie zu sichern. **Erneut verarbeiten** ersetzt die Korrekturen und erzeugt neue Abschnitte.

## Zugehörige MCP-Werkzeuge

- `platform_transcription_segment_update` korrigiert oder prüft einen Abschnitt ab **Bearbeiter:in** mit Schreibrechten für die Ablage.
- `platform_activity_transcription_segment_update` ermöglicht dieselbe Korrektur ab **Benutzer:in** mit Schreibzugriff auf die Chat- oder Transkriptionsaktivität.
- `platform_file_read` liest ab **Benutzer:in** mit Dateizugriff das verfügbare Transkript. `platform_file_download` liefert mit denselben Rechten eine 60 Sekunden gültige Downloadadresse für die Originalaufnahme.

Der SRT-Export wird im Browser aus den gespeicherten Abschnitten erzeugt und hat kein eigenes MCP-Werkzeug. Die Textschreibwerkzeuge können kein gesamtes Transkript ersetzen.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).
