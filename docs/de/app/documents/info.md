---
title: "Informationen zu einer Dokumentenablage"
description: "Suchverfahren, Transkriptor und Arbeitsplatz einer Ablage prüfen."
lang: de
meta:
  app_urls: ["/app/documents/[documentRepositoryId]/info"]
  required_role: "Benutzer:in (user) oder höher im Arbeitsplatz der Ablage."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-12-21"
  source_files:
    [
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/info/page.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/TabsDocumentRepository.tsx",
      "apps/web/app/_models/getRepositoryHtmlPreview.ts",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryInfo.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryInfoHtmlPreview.tsx",
    ]
---

# Informationen zu einer Dokumentenablage

Öffne den Reiter **Info** innerhalb einer Ablage oder wähle **Infos** an ihrer Karte. Hier siehst du, wie die Ablage eingerichtet ist.

Unter der Ablagekarte öffnest du das Hauptverzeichnis oder änderst die Favoritenmarkierung. Wer den Arbeitsplatz administriert, kann die Ablage hier auch exportieren, einem XRAG-Paket hinzufügen, bearbeiten oder nach Bestätigung löschen.

Klappe die Bereiche auf, um die Einstellungen zu prüfen.

- Unter **Schlüsselwortsuche** und **Semantische Suche** siehst du, welche Suchverfahren aktiv sind und welches Embedding-Modell die Ablage verwendet.
- **Transkriptor** zeigt die Zuordnung für Audio- und Videodateien.
- **Arbeitsplatz** zeigt, zu welchem Bereich die Ablage gehört.
- Falls eingerichtet, zeigt **HTML-Vorschau** die Reihenfolge der [Startdateien](files.md#html-seiten-und-startdateien) und ob sie automatisch geöffnet werden.

Über **Zum Transkriptor** oder **Zum Arbeitsplatz** öffnest du die jeweilige Ressource. Wird eine Zuordnung als unbekannt angezeigt, lass die Arbeitsplatzadministration das Modell beziehungsweise den Transkriptor und deine Zugriffsrechte prüfen.

**Dateien** öffnet die Liste im Hauptverzeichnis. Mit Administrationsrechten kannst du unter **Bearbeiten** die [Konfiguration der Ablage](edit.md) ändern.

## Zugehörige MCP-Werkzeuge

- `platform_repositories_list` liest die zugänglichen Konfigurationen einschließlich der Startdateien ab der Stufe **Benutzer:in** mit Lesezugriff. Die interaktive HTML-Vorschau benötigt einen Browser. Mit `platform_favorites_update` änderst du auf derselben Stufe die Favoriten deines eigenen Kontos.
- `platform_repository_update` und `platform_repository_delete` ändern oder löschen die Konfiguration. Dafür brauchst du mindestens die Stufe **Arbeitsplatzadministrator:in** und Administratorrechte im betroffenen Arbeitsplatz.
- `platform_xrag_export` exportiert das Objekt, `platform_xrag_saved_package_add` fügt es deiner persönlichen Paketauswahl hinzu. Beide benötigen mindestens die Stufe **Arbeitsplatzadministrator:in** und Exportrechte für die ausgewählten Objekte.
