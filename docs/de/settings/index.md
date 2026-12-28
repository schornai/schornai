---
title: "Administration der Instanz"
description: "Benutzer:innen, Arbeitsplätze, Startseite, Verbindungen, SSO, XRAG und Darstellung verwalten."
lang: de
meta:
  app_urls: ["/settings"]
  required_role: "Administrator:in (admin), global."
  role_scope: "Gesamte Instanz"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-12-28"
  source_files:
    [
      "apps/web/app/(settings)/settings/workspace/[workspaceId]/page.tsx",
      "apps/web/app/(settings)/settings/page.tsx",
      "apps/web/app/(settings)/settings/start-page/page.tsx",
      "apps/web/app/(settings)/_components/Sidebar.tsx",
    ]
---

# Administration der Instanz

Globale Administrator:innen öffnen die **Einstellungen** über das Kontomenü oder die Verwaltungsnavigation. Arbeitsplatzadministrator:innen erreichen die Verwaltung ihres eigenen Arbeitsplatzes über **Arbeitsplätze → Arbeitsplatz öffnen → Bearbeiten**.

Die Kachelübersicht enthält auch **Verbindungen** für die zentralen OAuth-Apps und Suchzugänge.

| Bereich                             | Aufgabe                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------ |
| [Benutzer:innen](user/index.md)     | Lokale Konten anlegen, Profile und Rechte verwalten                      |
| [Arbeitsplätze](workspace/index.md) | Bereiche anlegen, beschreiben und Berechtigungen zuweisen                |
| [Startseite](start-page.md)         | Dashboard oder Standardagenten vorgeben und persönliche Auswahl erlauben |
| [Verbindungen](connections.md)      | OAuth-Apps und Staan-/Brave-Suchzugänge zentral verwalten                |
| [SSO Anbieter](sso.md)              | Einen SAML-2.0-Anbieter und Attributzuordnungen einrichten               |
| [XRAG hochladen](xrag.md)           | Bereitgestellte Pakete zur Installation oder Aktualisierung übergeben    |
| [Darstellung](theme.md)             | Logo, Texte, Farbpalette und Design der Web-App verwalten                |

## Einen neuen Bereich für ein Team vorbereiten

1. [Arbeitsplatz anlegen](workspace/new.md).
2. Lokale [Konten anlegen](user/new.md) oder den vorgesehenen SSO-Zugang einrichten.
3. Personen die passenden Arbeitsplatzrollen zuweisen.
4. Einen [Transkriptor](../app/transcribe/new.md), eine [Dokumentenablage](../app/documents/new.md) und/oder einen [Agenten](../agent/new.md) nach Bedarf bereitstellen.
5. Den Ablauf mit einem Konto der tatsächlich vorgesehenen Benutzerrolle prüfen.

Unter [Modelle](models.md) in der Verwaltungsnavigation oder im Kontomenü sehen Arbeitsplatzadministrator:innen und globale Administrator:innen lokale und externe Modelle. Beide können veröffentlichte lokale Modelle einzeln exportieren oder einem [XRAG-Paket](xrag.md) hinzufügen. Bei automatisch erkannten Ollama-Modellen ist das nur mit globalen Administratorrechten möglich, solange das Modell verfügbar ist. Die globale Administration kann außerdem die Ollama-Modellliste aktualisieren, Modelle aus der verbundenen Instanz löschen und externe Verbindungen verwalten.

Die Begleitprogramme [Desktop-App](../desktop/index.md) und [Service und Mac-App](../box-admin/index.md) sind separat beschrieben. Hinweise für Wartung und Konfiguration findest du unter [Sicherheit und Betrieb](../hilfe/sicherheit-und-betrieb.md).

Unter [Cluster](../cluster/index.md) findest du eine Kachelübersicht zu [Service](../service/index.md), [Aufgabenstapel](../tasks/index.md) und [Artefakten](../artifacts/index.md). Dieselben Ziele stehen als Unterpunkte in der Navigation.

## Zugehörige MCP-Werkzeuge

`platform_start_page_get` zeigt ab Stufe **Benutzer:in** die Systemvorgabe und die für das Konto verfügbaren Agenten. Mit `platform_system_start_page_update` ändern globale Administrator:innen auf Stufe **Globale:r Administrator:in** die Vorgabe und die Freigabe persönlicher Startseiten. Zugriffsrechte auf Agenten bleiben unverändert.

`platform_models_list` zeigt ab Stufe **Benutzer:in** lesbare Modellmetadaten. `platform_xrag_export` liefert ein lokales Modellarchiv und `platform_xrag_saved_package_add` nimmt ein lokales Modell in das eigene Paket auf. Beide benötigen mindestens **Arbeitsplatzadministrator:in** und Zugriff auf das Modell. Für automatisch erkannte Ollama-Modelle brauchst du globale Administratorrechte und die Stufe **Globale:r Administrator:in**. Der Export benötigt Zugriff auf die Modelldateien auf dem Core-Host oder ein veröffentlichtes Archiv. [Werkzeuge der Modellverwaltung](models.md#zugehörige-mcp-werkzeuge).
