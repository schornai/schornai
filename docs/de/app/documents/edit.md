---
title: "Eine Dokumentenablage konfigurieren"
description: "Suchindex, Transkriptor und allgemeine Einstellungen einer Ablage ändern."
lang: de
meta:
  app_urls: ["/app/documents/[documentRepositoryId]/edit"]
  required_role: "Arbeitsplatzadministrator:in (workspace-admin) oder Administrator:in (admin)."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Für semantische Suche: ein Embedding-Modell; für Audio und Video: ein Transkriptor."
  status: "verfügbar"
  last_verified: "2026-12-21"
  source_files:
    [
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditorSettingsAppearance.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditorSettingsHtmlPreview.tsx",
      "packages/database/src/documentRepositories/_schema.ts",
      "apps/web/app/_models/getRepositoryHtmlPreview.ts",
      "packages/realtime/src/platform/tools.ts",
      "packages/realtime/src/platform/storageTools.ts",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditorOverview.tsx",
      "apps/web/app/_actions/storageQueueProcessFiles.ts",
      "apps/web/app/(main)/app/documents/_actions/updateDocumentRepository.ts",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditor.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditorFeaturesIndex.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditorFeaturesTranscriber.tsx",
    ]
---

# Eine Dokumentenablage konfigurieren

Öffne **Bearbeiten** an einer Dokumentenablage. Der Editor gliedert sich in **Übersicht**, **Funktionen** und **Einstellungen**. Änderungen übernimmst du mit **Speichern** beziehungsweise **Dokumentenablage speichern**.

Die **Übersicht** gruppiert Suche und Transkriptor unter **Funktionen**, den Arbeitsplatz und eine konfigurierte HTML-Vorschau unter **Einstellungen**. Über den Titel oder Hilfetext einer Gruppe öffnest du den zugehörigen Reiter. Am Ende der Übersicht kannst du die Dokumentenablage speichern, als neue Ablage speichern oder löschen. Beim Anlegen steht dort **Dokumentenablage erstellen**.

## Funktionen ändern

Unter **Suchindex** schaltest du Schlüsselwortsuche und semantische Suche unabhängig ein oder aus. Für die semantische Suche wählst du ein lokales oder externes Embedding-Modell. Ein externer Anbieter erhält beim Indexieren die Textabschnitte der Dateien und bei der Suche den Suchtext. Wenn du beide Verfahren ausschaltest, entfällt der Reiter **Volltextsuche**. Die Dateiansicht bleibt verfügbar.

Unter **Transkriptor** wählst du die Konfiguration für neue Audio- und Videodateien. Ein zugeordneter Transkriptor ermöglicht außerdem die direkte [Aufnahme](../transcribe/aufnahme.md).

Verarbeite bestehende Dateien nach einem Wechsel des Embedding-Modells erneut, damit Suche und Index dasselbe Modell verwenden. Wähle dafür im Aktionsmenü jeder Datei **Erneut verarbeiten**. So kannst du auch eine vorhandene Aufnahme mit einem anderen Transkriptor verarbeiten.

Dabei werden bisherige Extraktionen und manuelle Transkriptkorrekturen ersetzt. Prüfe anschließend **Text für KI** beziehungsweise **Transkription** und die Suchergebnisse. Den vorherigen Stand kannst du im [Versionsverlauf](files.md#eine-frühere-version-wiederherstellen) wiederherstellen.

## Allgemeine Einstellungen

Unter **Einstellungen** änderst du Name, Beschreibung, Icon, Farbe und Arbeitsplatz. Der Arbeitsplatz bestimmt, wer Zugriff auf die Ablage hat. Prüfe deshalb bestehende Agentenverbindungen und die Berechtigungen des Zielarbeitsplatzes. Die [Standardpalette](../../settings/theme.md#farbauswahl) zeigt dir unter **Weitere Farben** auch die bisherigen Farbtöne.

Rücksetzsymbole verwerfen einzelne Änderungen. **Änderungen verwerfen** setzt nach Bestätigung alle noch nicht gespeicherten Editoränderungen zurück.

### HTML-Vorschau für Ordner einrichten

1. Öffne **Einstellungen → HTML-Vorschau**.
2. Aktiviere **Startdatei beim Öffnen eines Ordners anzeigen**. Diese Einstellung ist zunächst ausgeschaltet.
3. Trage unter **Startdateien** pro Zeile einen Namen mit der Endung `.html` oder `.htm` ein. Verwende den exakten Dateinamen aus der Ablage einschließlich Groß- und Kleinschreibung. Die Liste braucht mindestens einen Eintrag. Pfade, doppelte Namen und Leerzeilen sind unzulässig.
4. Wähle **Speichern** und öffne einen Ordner mit einer passenden Datei.

![Aktivierte HTML-Vorschau mit index.html und index.htm als Startdateien in dieser Reihenfolge](../../assets/ablage-html-vorschau.png)

Im Hauptverzeichnis und in jedem Unterordner öffnet die App die erste passende Datei der Liste. Voreingestellt sind `index.html` und danach `index.htm`. Ohne Treffer öffnet sich die Dateiliste. Schaltest du das automatische Öffnen aus, bleiben die Namen gespeichert und du kannst einzelne Dateien über die Liste öffnen.

Die [Vorschau](files.md#html-seiten-und-startdateien) führt das JavaScript der Seite für alle Leseberechtigten aus. Wer Dateien bearbeiten darf, kann auch die Startdatei und ihre Skripte ändern.

## Kopieren und löschen

**Als neue Dokumentenablage speichern** kopiert die Konfiguration in eine leere Ablage. Übertrage die benötigten Dateien anschließend mit [Kopieren](files.md#kopieren-und-verschieben) oder lade sie in die neue Ablage hoch.

**Dokumentenablage löschen** entfernt nach Bestätigung auch die Versionsverläufe und den Papierkorb. Du kannst die Ablage in der App nicht wiederherstellen. Die 30-Tage-Frist gilt nur für einzelne Dateien innerhalb einer bestehenden Ablage. Lade benötigte Dateien vorher herunter und trenne die Ablage von betroffenen Agentenrollen. Die Betriebsadministration kümmert sich um verbliebene Speicherobjekte und Backups.

## Zugehörige MCP-Werkzeuge

- Ab **Benutzer:in** mit Leserechten liefert `platform_repositories_list` die verfügbaren Ablagen mit ihren Einstellungen. `platform_documents_search` verwendet die eingerichteten Suchverfahren.
- Ab **Bearbeiter:in** mit Schreibrechten listet `platform_file_history` die gespeicherten Stände einer Datei auf. `platform_file_compare` liefert die Texte zweier Versionen bis 1 MiB je Stand. `platform_file_restore` stellt einen früheren Stand wieder her. Die [Dateianleitung](files.md#zugehörige-mcp-werkzeuge) erklärt Fristen und Grenzen.
- Ab **Arbeitsplatzadministrator:in** mit Administrationsrechten im betroffenen Arbeitsplatz verwaltest du Ablagen mit `platform_repository_create`, `platform_repository_update` und `platform_repository_delete`. Bei einem Arbeitsplatzwechsel brauchst du diese Rechte an Quelle und Ziel. Das Löschen umfasst Versionsverläufe und Papierkorb.

Übergib bei Änderungen die vollständige Konfiguration. Für externe Embedding-Modelle gehören Kennung und Vektordimension in den semantischen Index. Für die Ordnervorschau bestimmen `repository.htmlPreview.autoOpen` und `repository.htmlPreview.startFiles`, ob und in welcher Reihenfolge Startdateien geöffnet werden. Fehlt `htmlPreview`, ist das automatische Öffnen aus. Die interaktive Vorschau läuft nur im Browser.

Die gemeinsamen Berechtigungsregeln stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).
