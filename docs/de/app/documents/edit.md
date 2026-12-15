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
  last_verified: "2026-12-03"
  source_files:
    [
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditorSettingsAppearance.tsx",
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

Die **Übersicht** gruppiert Suche und Transkriptor unter **Funktionen**, den Arbeitsplatz unter **Einstellungen**. Über den Titel oder Hilfetext einer Gruppe öffnest du den zugehörigen Reiter. Am Ende der Übersicht kannst du die Dokumentenablage speichern, als neue Ablage speichern oder löschen. Beim Anlegen steht dort **Dokumentenablage erstellen**.

## Funktionen ändern

Unter **Suchindex** schaltest du Schlüsselwortsuche und semantische Suche unabhängig ein oder aus. Für die semantische Suche wählst du ein lokales oder externes Embedding-Modell. Ein externer Anbieter erhält beim Indexieren die Textabschnitte der Dateien und bei der Suche den Suchtext. Verarbeite bestehende Dateien nach einem Modellwechsel erneut, damit Suchanfragen und Dokumentvektoren dasselbe Modell verwenden. Werden beide Verfahren deaktiviert, ist die Ablage weiterhin ein Dateibereich, bietet aber keinen aktivierten Volltextsuch-Reiter.

Unter **Transkriptor** wählst du die Konfiguration für neue Audio- und Videodateien. Ein zugeordneter Transkriptor ermöglicht außerdem die direkte [Aufnahme](../transcribe/aufnahme.md).

Nach einem Modell- oder Transkriptorwechsel öffne eine vorhandene Datei und prüfe Textvorschau und Suchergebnisse. Um eine Datei mit der neuen Konfiguration zu verarbeiten, wähle in ihrem Aktionsmenü **Erneut verarbeiten**. Lade manuelle Textkorrekturen vorher herunter: Die erneute Verarbeitung ersetzt sie. Für die gesamte Ablage gibt es keinen gemeinsamen Neuverarbeitungsbefehl.

## Allgemeine Einstellungen

Unter **Einstellungen** änderst du Name, Beschreibung, Icon, Farbe und Arbeitsplatz. Ein Arbeitsplatzwechsel verändert den Zugangskontext. Prüfe deshalb bestehende Agentenverbindungen und die Berechtigungen des Zielarbeitsplatzes. Die [Standardpalette](../../settings/theme.md#farbauswahl) zeigt dir unter **Weitere Farben** auch die bisherigen Farbtöne.

Rücksetzsymbole verwerfen einzelne Änderungen. **Änderungen verwerfen** setzt nach Bestätigung alle noch nicht gespeicherten Editoränderungen zurück.

## Kopieren und löschen

**Als neue Dokumentenablage speichern** kopiert die Konfiguration in eine leere Ablage. Übertrage die benötigten Dateien anschließend mit [Kopieren](files.md#kopieren-und-verschieben) oder lade sie in die neue Ablage hoch.

**Dokumentenablage löschen** entfernt die Ressource nach Bestätigung und kann in der Oberfläche nicht rückgängig gemacht werden. Lade benötigte Dateien vorher herunter und entferne die Verbindung aus betroffenen Agentenrollen. Für die Bereinigung verbliebener Storage-Objekte und Backups ist die Betriebsadministration zuständig.

## Zugehörige MCP-Werkzeuge

**Mindeststufe:** Arbeitsplatzadministrator:in. `platform_repositories_list` liest zugängliche Ablagen ab Benutzerstufe. `platform_repository_create`, `platform_repository_update` und `platform_repository_delete` verwalten Ablagen; Änderungen prüfen Quell- und Zielarbeitsplatz. Bei einem externen Embedding-Modell übergibst du dessen Kennung und Vektordimension im semantischen Index. `platform_documents_search` nutzt den konfigurierten Anbieter ab Benutzerstufe mit Lesezugriff auf die Ablage.

Verbindung und gemeinsame Berechtigungsregeln: [Plattformzugriff](../../agent/edit/plattformzugriff.md).
