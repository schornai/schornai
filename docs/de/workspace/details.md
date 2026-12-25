---
title: "In einem Arbeitsplatz arbeiten"
description: "Beschreibung, Dokumentation und verfügbare Inhalte eines Arbeitsplatzes öffnen."
lang: de
meta:
  app_urls: ["/workspace/[workspaceId]"]
  required_role: "Benutzer:in (user) oder höher im betreffenden Arbeitsplatz."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-12-19"
  source_files:
    [
      "apps/web/app/(main)/workspace/[workspaceId]/page.tsx",
      "apps/web/app/(main)/workspace/_components/WorkspaceIconGroupActions.tsx",
      "apps/web/app/(settings)/settings/workspace/[workspaceId]/page.tsx",
    ]
---

# In einem Arbeitsplatz arbeiten

Auf der Detailseite siehst du den Namen, die Beschreibung und gegebenenfalls die Dokumentation des Arbeitsplatzes. Darunter findest du die für dich verfügbaren Inhalte.

## Inhalte nutzen

1. Lies die Beschreibung des Arbeitsplatzes. Sie kann Hinweise zu Zielgruppe, Daten oder Arbeitsabläufen enthalten.
2. Öffne über die passende Karte einen [Agenten](../agent/index.md), eine [Dokumentenablage](../app/documents/index.md), eine [Datenbank](../app/databases.md) oder einen [Transkriptor](../app/transcribe/index.md).
3. Nutze die Symbole der Karte für Informationen, Favoriten oder einen neuen Chat beziehungsweise eine neue Transkription.
4. Unter **Deine Rolle** siehst du deine Berechtigung für diesen Arbeitsplatz.

Bei **Noch keine Inhalte** kann die Arbeitsplatzadministration einen [Agenten](../agent/new.md), eine [Dokumentenablage](../app/documents/new.md), eine [Datenbank](../app/databases.md#datenbank-einrichten) oder einen [Transkriptor](../app/transcribe/new.md) anlegen und diesem Arbeitsplatz zuordnen.

## Arbeitsplatz bearbeiten

Mit **Bearbeiten** öffnest du die [Verwaltungsseite](../settings/workspace/details.md). Dafür brauchst du Arbeitsplatzadministratorrechte in diesem Arbeitsplatz oder globale Administratorrechte. Arbeitsplatzadministrator:innen können dort Name, Beschreibung und Dokumentation bearbeiten. **Mitgliedschaften, automatischer Beitritt und SSO-Zuweisungen bleiben ausschließlich der globalen Administration vorbehalten.** Wende dich für Änderungen daran an die globale Administration.

## Zugehörige MCP-Werkzeuge

Ab Stufe **Benutzer:in** kannst du mit `platform_workspaces_list` deine Arbeitsplätze abrufen. `platform_agents_list`, `platform_repositories_list`, `platform_databases_list` und `platform_transcribers_list` zeigen die Agenten, Ablagen, Datenbanken und Transkriptoren, für die du Leserechte hast.

Mit `platform_workspace_update` kannst du ab Stufe **Arbeitsplatzadministrator:in** den Namen und die Beschreibung eines von dir verwalteten Arbeitsplatzes ändern. Für [Mitgliedschaften und SSO-Zuweisungen](../settings/workspace/details.md) brauchst du globale Administrationsrechte.
