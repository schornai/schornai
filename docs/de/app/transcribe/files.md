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
5. Öffne die Datei. Über **Vorschau** spielst du die Aufnahme ab. Wähle **Transkription**, um die Abschnitte mit Zeitmarken und den zugehörigen Player zu sehen.
6. [Prüfe und korrigiere das Ergebnis](transkription.md), bevor du es weiterverwendest.

Bei reinen Audioaufnahmen einschließlich WebM ohne Bild zeigt **Vorschau** während der Wiedergabe ein Frequenzspektrum, sofern der Browser es unterstützt. **Vollbild** nutzt die ganze Seite innerhalb des Browser-Tabs.

## Mehrere Dateien und Wiederfinden

Du kannst mehrere Medien in einer Aktivität sammeln. Mit Ordnern und Ansichtsoptionen organisierst du sie wie in der [allgemeinen Dateiansicht](../documents/files.md). Über den [Verlauf](../../activity/index.md) kannst du die Transkription später wieder öffnen.

Du kannst [Textdateien anlegen und bearbeiten](../documents/files.md#neue-datei-und-text-bearbeiten), einzelne Dateien umbenennen oder löschen und Original und verarbeiteten Text getrennt herunterladen. **Erneut verarbeiten** startet die Transkription nach Bestätigung neu und ersetzt vorhandene manuelle Textkorrekturen. Solange eine Verarbeitung läuft, werden keine weiteren parallelen Verarbeitungen derselben Datei gestartet.

Über **Kopieren** oder **Verschieben** im Aktionsmenü einer Datei überträgst du sie in eine Dokumentenablage mit eigenen Schreibrechten. Wähle einen vorhandenen Zielordner. Original und Transkript einschließlich manueller Korrekturen werden übernommen; der Suchindex wird aus diesem Text aufgebaut, ohne das Medium erneut zu transkribieren. Beim Verschieben wird die Quelle nach erfolgreicher Übertragung entfernt. Bestehende Zieldateien werden nicht überschrieben. Weitere Einzelheiten und mögliche Teilfehler beschreibt die [Dateiverwaltung](../documents/files.md#kopieren-und-verschieben).

Unter **Info** findest du das verwendete Transkriptionsmodell und den Prompt mit Fachbegriffen.

## Wenn kein Transkript erscheint

Prüfe den Verarbeitungsstatus und ob ein Transkriptionsmodell verfügbar ist. Wähle unter **Transkription** nach dem Abschluss **Neu laden**. Bei einer großen Datei oder ausgelasteten Instanz kann die Verarbeitung länger dauern. Wenn Text vorhanden ist, der Browser die Aufnahme aber nicht abspielen kann, lade über **Original herunterladen** die Datei herunter und öffne sie in einem passenden Mediaplayer.

Bei einem dauerhaften Fehler notiere Dateityp, ungefähre Länge und die Meldung für die Administration.

Verwende für eine Zusammenfassung des fertigen Textes anschließend einen geeigneten Agenten. Der Transkriptor selbst dient der Verschriftlichung.

## Zugehörige MCP-Werkzeuge

- `platform_activity_create`: Chat- oder Transkriptionsaktivität anlegen. Mindeststufe: **Benutzer:in**.
- `platform_files_list`: Dateien und Ordner auflisten. Mindeststufe: **Benutzer:in**.
- `platform_activity_file_upload`: Datei bis 1 MiB als Base64 hochladen und verarbeiten. Mindeststufe: **Benutzer:in**.
- `platform_activity_file_upload_url`: Uploadadresse für größere Dateien erhalten. Mindeststufe: **Benutzer:in**.
- `platform_activity_file_write` speichert ab **Benutzer:in** mit Schreibzugriff auf die Aktivität Text- und Codeoriginale bis 1 MiB UTF-8. Verwende zum Anlegen `createIfMissing: true`, bei Änderungen den bisherigen Quelltext als `expectedText`.
- `platform_activity_file_process`: Extraktion, Indexierung oder Transkription starten. Mindeststufe: **Benutzer:in**.
- `platform_file_download` liefert ab **Benutzer:in** mit Dateizugriff eine 60 Sekunden gültige Adresse für das Original. Die Wiedergabe und das Frequenzspektrum benötigen einen Browser.
- `platform_file_read` liest ab **Benutzer:in** mit Dateizugriff die verfügbaren Transkriptabschnitte. Mit `platform_activity_transcription_segment_update` korrigierst oder prüfst du mit derselben Stufe und Schreibzugriff einen einzelnen Abschnitt der Aktivitätsdatei.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).
