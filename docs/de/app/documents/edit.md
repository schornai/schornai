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

Unter **Suchindex** schaltest du Schlüsselwortsuche und semantische Suche unabhängig ein oder aus. Für die semantische Suche wählst du ein lokales oder externes Embedding-Modell. Ein externer Anbieter erhält beim Indexieren die Textabschnitte der Dateien und bei der Suche den Suchtext. Verarbeite bestehende Dateien nach einem Modellwechsel erneut, damit Suchanfragen und Dokumentvektoren dasselbe Modell verwenden. Werden beide Verfahren deaktiviert, ist die Ablage weiterhin ein Dateibereich, bietet aber keinen aktivierten Volltextsuch-Reiter.

Unter **Transkriptor** wählst du die Konfiguration für neue Audio- und Videodateien. Ein zugeordneter Transkriptor ermöglicht außerdem die direkte [Aufnahme](../transcribe/aufnahme.md).

Nach einem Modell- oder Transkriptorwechsel öffne eine vorhandene Datei und prüfe **Text für KI** beziehungsweise **Transkription** sowie die Suchergebnisse. Um eine Datei mit der neuen Konfiguration zu verarbeiten, wähle in ihrem Aktionsmenü **Erneut verarbeiten**. Die erneute Verarbeitung ersetzt bisherige Extraktionen und manuelle Transkriptkorrekturen. Den vorherigen Stand kannst du im [Versionsverlauf](files.md#eine-frühere-version-wiederherstellen) wiederherstellen. Für die gesamte Ablage gibt es keinen gemeinsamen Neuverarbeitungsbefehl.

## Allgemeine Einstellungen

Unter **Einstellungen** änderst du Name, Beschreibung, Icon, Farbe und Arbeitsplatz. Ein Arbeitsplatzwechsel verändert den Zugangskontext. Prüfe deshalb bestehende Agentenverbindungen und die Berechtigungen des Zielarbeitsplatzes. Die [Standardpalette](../../settings/theme.md#farbauswahl) zeigt dir unter **Weitere Farben** auch die bisherigen Farbtöne.

Rücksetzsymbole verwerfen einzelne Änderungen. **Änderungen verwerfen** setzt nach Bestätigung alle noch nicht gespeicherten Editoränderungen zurück.

### HTML-Vorschau für Ordner einrichten

1. Öffne **Einstellungen → HTML-Vorschau**.
2. Aktiviere **Startdatei beim Öffnen eines Ordners anzeigen**. Diese Einstellung ist zunächst ausgeschaltet.
3. Trage unter **Startdateien** pro Zeile einen Namen mit der Endung `.html` oder `.htm` ein. Verwende den exakten Dateinamen aus der Ablage einschließlich Groß- und Kleinschreibung. Die Liste braucht mindestens einen Eintrag. Pfade, doppelte Namen und Leerzeilen sind unzulässig.
4. Wähle **Speichern** und öffne einen Ordner mit einer passenden Datei.

![Aktivierte HTML-Vorschau mit index.html und index.htm als Startdateien in dieser Reihenfolge](../../assets/ablage-html-vorschau.png)

Die Reihenfolge gilt für das Hauptverzeichnis und jeden Unterordner. Mit der Vorgabe leitet die App direkt zu `index.html` oder ersatzweise zu `index.htm` weiter. Gibt es in diesem Ordner keine der Dateien, erscheint die Dateiliste. Über den Ordnernamen im Pfad über der Datei gelangst du zur Liste. Der Reiter **Vorschau** öffnet die Startdatei erneut. Alle Leseberechtigten sehen die [Vorschau](files.md#html-seiten-und-startdateien). Darin läuft auch JavaScript aus der Seite. Wer Dateien bearbeiten darf, kann die Startdatei und ihre Skripte ändern.

Du kannst das automatische Öffnen jederzeit ausschalten. Die Namen bleiben gespeichert und einzelne HTML-Dateien lassen sich weiter von Hand öffnen.

## Kopieren und löschen

**Als neue Dokumentenablage speichern** kopiert die Konfiguration in eine leere Ablage. Übertrage die benötigten Dateien anschließend mit [Kopieren](files.md#kopieren-und-verschieben) oder lade sie in die neue Ablage hoch.

**Dokumentenablage löschen** entfernt die gesamte Ressource nach Bestätigung. Dabei gehen auch die Versionsverläufe und der Papierkorb dieser Ablage verloren. Die 30-Tage-Frist gilt nur für einzelne Dateien innerhalb einer bestehenden Ablage. Das Löschen der Ablage kannst du in der Oberfläche nicht rückgängig machen. Lade benötigte Dateien vorher herunter und entferne die Verbindung aus betroffenen Agentenrollen. Für die Bereinigung verbliebener Storage-Objekte und Backups ist die Betriebsadministration zuständig.

## Zugehörige MCP-Werkzeuge

**Mindeststufe:** Arbeitsplatzadministrator:in. `platform_repositories_list` liest zugängliche Ablagen ab Benutzerstufe. `platform_repository_create`, `platform_repository_update` und `platform_repository_delete` verwalten Ablagen; Änderungen prüfen Quell- und Zielarbeitsplatz. Bei einem externen Embedding-Modell übergibst du dessen Kennung und Vektordimension im semantischen Index. `platform_documents_search` nutzt den konfigurierten Anbieter ab Benutzerstufe mit Lesezugriff auf die Ablage.

`platform_repository_delete` entfernt auch die Versionsverläufe und den Papierkorb der Ablage. Ab **Bearbeiter:in** mit Schreibrechten an der Ablage listet `platform_file_history` die gespeicherten Stände einer Datei auf. Mit denselben Rechten liefert `platform_file_compare` die Texte zweier Versionen bis 1 MiB je Stand und `platform_file_restore` stellt einen früheren Stand wieder her. Die [Dateianleitung](files.md#zugehörige-mcp-werkzeuge) erklärt Fristen und Grenzen. Die gemeinsamen Berechtigungsregeln stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).

Mit `platform_repository_create` und `platform_repository_update` stellst du als **Arbeitsplatzadministrator:in** über `repository.htmlPreview.autoOpen` das automatische Öffnen und über `repository.htmlPreview.startFiles` die geordnete Liste der Dateinamen ein. Bei der Aktualisierung übergibst du die vollständige Konfiguration. Fehlt `htmlPreview`, ist das automatische Öffnen aus. `platform_repositories_list` liefert die gespeicherten Einstellungen ab **Benutzer:in** mit Lesezugriff. Die interaktive Vorschau läuft nur im Browser.
