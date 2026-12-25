---
title: "Audio- und Videodateien transkribieren"
description: "Eine neue Transkriptionsaktivität starten und vorhandene Medien hochladen."
lang: de
meta:
  app_urls:
    [
      "/app/transcribe/[transcriberId]/[activityId]",
      "/app/transcribe/[transcriberId]/[activityId]/files/[[...path]]",
    ]
  required_role: "Benutzer:in (user) oder höher; Zugriff auf Transkriptor und Aktivität."
  role_scope: "Transkriptor und zugängliche Aktivität"
  prerequisites: "Verfügbarer Transkriptor mit Modell und eine unterstützte Audio- oder Videodatei."
  status: "verfügbar"
  last_verified: "2026-12-24"
  source_files:
    [
      "apps/web/app/(main)/app/transcribe/_components/TranscriberIconGroupActions.tsx",
      "apps/web/app/(main)/app/transcribe/[transcriberId]/[activityId]/files/_components/Folder.tsx",
      "apps/web/app/(main)/app/transcribe/[transcriberId]/[activityId]/files/_components/File.tsx",
      "apps/web/app/_components/StorageFilePreview.tsx",
      "apps/web/app/_components/StorageMediaPreview.tsx",
      "packages/realtime/src/documents/storage/createStorageProcessingTask.ts",
      "packages/realtime/src/documents/storage/transferStorageFile.ts",
      "packages/realtime/src/platform/storageTools.ts",
    ]
---

# Audio- und Videodateien transkribieren

Verwende diesen Ablauf für eine bereits vorhandene Aufnahme. Für eine neue Browseraufnahme siehe [Audio aufnehmen](aufnahme.md).

## Vom Upload zum Text

1. Öffne **Apps → Transkription** und wähle einen passenden Transkriptor.
2. Klicke auf **Neue Transkription**. Die App öffnet einen neuen Dateibereich mit eigener Aktivitätskennung.
3. Wähle **Datei hochladen** oder ziehe die Audio- beziehungsweise Videodateien in die Ansicht.
4. Warte auf das Ende von Upload und Verarbeitung.
5. Öffne die Datei und wähle **Transkription**. Dort siehst du die Abschnitte mit Zeitmarken und kannst die Aufnahme abspielen.
6. [Prüfe und korrigiere das Ergebnis](transkription.md), bevor du es weiterverwendest.

Zum Abspielen der Aufnahme ohne Transkript wähle die [Vorschau](../documents/files.md#vorschau-und-dateitypen).

## Mehrere Dateien und Wiederfinden

Du kannst mehrere Medien in einer Aktivität sammeln. Mit Ordnern und Ansichtsoptionen organisierst du sie wie in der [allgemeinen Dateiansicht](../documents/files.md). Über den [Verlauf](../../activity/index.md) kannst du die Transkription später wieder öffnen.

Das Dateimenü bietet getrennte Downloads für Original und Transkript. Du kannst außerdem [Textdateien anlegen und bearbeiten](../documents/files.md#neue-datei-und-text-bearbeiten), Dateien umbenennen oder endgültig löschen.

Über [Kopieren oder Verschieben](../documents/files.md#kopieren-und-verschieben) überträgst du Original und Transkript samt Korrekturen in eine Dokumentenablage mit eigenen Schreibrechten. Wähle einen vorhandenen Zielordner. Die App erstellt den Suchindex aus dem Transkript und überschreibt keine vorhandenen Dateien. Beim Verschieben entfernt sie die Quelle erst nach erfolgreicher Übertragung.

Unter **Info** findest du das verwendete Transkriptionsmodell und den Prompt mit Fachbegriffen.

## Wenn kein Transkript erscheint

- Prüfe den Verarbeitungsstatus und ob ein Transkriptionsmodell verfügbar ist. Große Dateien oder eine ausgelastete Instanz können die Verarbeitung verzögern. Wähle nach Abschluss unter **Transkription** die Aktion **Neu laden**.
- **Erneut verarbeiten** startet die Transkription nach Bestätigung neu und ersetzt manuelle Korrekturen. Eine laufende Verarbeitung derselben Datei kann nicht parallel gestartet werden.
- Ist der Text vorhanden, aber die Wiedergabe im Browser nicht möglich, wähle **Original herunterladen** und öffne die Datei in einem passenden Mediaplayer.

Bei einem dauerhaften Fehler notiere Dateityp, ungefähre Länge und die Meldung für die Administration.

Verwende für eine Zusammenfassung des fertigen Textes anschließend einen geeigneten Agenten. Der Transkriptor selbst dient der Verschriftlichung.

## Zugehörige MCP-Werkzeuge

- `platform_activity_create`: Chat- oder Transkriptionsaktivität anlegen. Mindeststufe: **Benutzer:in**.
- `platform_files_list`: Dateien und Ordner auflisten. Mindeststufe: **Benutzer:in**.
- `platform_activity_file_upload`: Datei bis 1 MiB als Base64 hochladen und verarbeiten. Mindeststufe: **Benutzer:in**.
- `platform_activity_file_upload_url`: Uploadadresse für größere Dateien erhalten. Mindeststufe: **Benutzer:in**.
- `platform_activity_file_write` speichert ab **Benutzer:in** mit Schreibzugriff auf die Aktivität Text- und Codeoriginale bis 1 MiB UTF-8. Verwende zum Anlegen `createIfMissing: true`, bei Änderungen den bisherigen Quelltext als `expectedText`.
- `platform_activity_file_process`: Extraktion, Indexierung oder Transkription starten. Mindeststufe: **Benutzer:in**.
- `platform_file_download` liefert ab **Benutzer:in** mit Dateizugriff eine 60 Sekunden gültige Adresse für das Original. Die interaktive Wiedergabe in der Vorschau benötigt einen Browser.
- `platform_file_read` liest ab **Benutzer:in** mit Dateizugriff die verfügbaren Transkriptabschnitte. Mit `platform_activity_transcription_segment_update` korrigierst oder prüfst du mit derselben Stufe und Schreibzugriff einen einzelnen Abschnitt der Aktivitätsdatei.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).
