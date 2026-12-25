---
title: "Eine Dokumentenablage erstellen"
description: "Arbeitsplatz, Suchverfahren und automatische Transkription für eine neue Ablage auswählen."
lang: de
meta:
  app_urls: ["/app/documents/new"]
  required_role: "Arbeitsplatzadministrator:in (workspace-admin) oder Administrator:in (admin)."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Verwaltbarer Arbeitsplatz; optional Embedding-Modell und Transkriptor."
  status: "verfügbar"
  last_verified: "2026-12-21"
  source_files:
    [
      "apps/web/app/(main)/app/documents/new/page.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditorFeatures.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditorSettingsHtmlPreview.tsx",
      "packages/realtime/src/platform/tools.ts",
    ]
---

# Eine Dokumentenablage erstellen

Eine neue Ablage braucht einen Namen und einen Arbeitsplatz. Suchverfahren und ein optionaler Transkriptor bestimmen, wie ihre Inhalte später genutzt werden können.

## Ablage anlegen

1. Öffne **Apps → Dokumentenablagen → Neue Dokumentenablage**.
2. Wähle unter **Einstellungen** den Arbeitsplatz und gib unter **Name** einen Namen für die Ablage ein.
3. Ergänze bei Bedarf eine Beschreibung, eine Farbe und ein Icon.
4. Öffne **Funktionen**. Die **Schlüsselwortsuche** ist bei einer neuen Ablage vorbereitet.
5. Aktiviere bei Bedarf **Semantische Suche** und wähle ein verfügbares **Embedding-Modell**.
6. Wähle einen **Transkriptor**, wenn hochgeladene Audio- und Videodateien automatisch verschriftlicht werden sollen.
7. Prüfe die Übersicht und wähle **Erstellen** beziehungsweise **Dokumentenablage erstellen**.
8. [Lade eine Datei hoch](files.md#dateien-hochladen) und prüfe nach der Verarbeitung den Inhalt unter **Text für KI** oder **Transkription**. Wenn ein Suchindex aktiv ist, kannst du die [Volltextsuche](search.md) testen.

![Einstellungen für Schlüsselwortsuche, semantische Suche und Embedding-Modell](../../assets/ablage-suchindex.png)

## Welche Suchfunktion passt?

**Schlüsselwortsuche** eignet sich für Namen, Bezeichnungen und konkrete Wörter. **Semantische Suche** sucht nach inhaltlicher Ähnlichkeit und benötigt ein Embedding-Modell. Du kannst beide Verfahren für die [Volltextsuche](search.md) kombinieren.

Wenn kein passendes Modell oder kein Transkriptor auswählbar ist, muss die zuständige Administration diese Ressource zuerst bereitstellen.

## Weitere Einstellungen

Sollen Ordner automatisch eine HTML-Startdatei öffnen, richte unter **Einstellungen** die [HTML-Vorschau](edit.md#html-vorschau-für-ordner-einrichten) ein.

Für die Nutzung durch einen Agenten richte anschließend eine [Verbindung in dessen Rolle](../../agent/edit/dokumentenablagen.md) ein.

## Zugehörige MCP-Werkzeuge

`platform_repository_create` erstellt eine Ablage ab **Arbeitsplatzadministrator:in** mit Administratorrechten im Zielarbeitsplatz. Optional aktivierst du die Ordnervorschau mit `repository.htmlPreview.autoOpen` und übergibst in `repository.htmlPreview.startFiles` die geordneten HTML-Dateinamen ohne Pfade. Das Werkzeug legt die Ablage ohne Dateien an. Die interaktive Vorschau benötigt einen Browser.
