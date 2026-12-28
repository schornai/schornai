---
title: "Arbeitsplätze administrieren"
description: "Arbeitsplätze finden, verwalten und mit allen Inhalten löschen."
lang: de
meta:
  app_urls: ["/settings/workspace"]
  required_role: "Administrator:in (admin), global."
  role_scope: "Gesamte Instanz"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-12-26"
  source_files:
    [
      "apps/web/app/(settings)/settings/workspace/[workspaceId]/page.tsx",
      "apps/web/app/(settings)/settings/workspace/page.tsx",
      "apps/web/app/(settings)/settings/workspace/_components/WorkspaceListOptionsDropdown.tsx",
    ]
---

# Arbeitsplätze administrieren

Unter **Einstellungen → Arbeitsplätze** verwaltest du die organisatorischen Bereiche der Instanz. Diese Verwaltungsübersicht ist von der [Arbeitsplatzübersicht für Anwender:innen](../../workspace/index.md) getrennt.

## Arbeitsplatz auswählen

Suche den gewünschten Arbeitsplatz und öffne seine [Detailseite](details.md). Die Liste zeigt Namen und Beschreibungen. Unter **Optionen** kannst du nach Namen sortieren, nach Anfangsbuchstaben gruppieren und die Ansicht speichern.

Über **Arbeitsplatz erstellen** beziehungsweise **Neuer Arbeitsplatz** öffnest du das [Anlegeformular](new.md).

## Was zum Arbeitsplatz gehört

Agenten, Dokumentenablagen, Datenbanken und Transkriptoren sind einem Arbeitsplatz zugewiesen. Die Berechtigung einer Person kann je Arbeitsplatz unterschiedlich sein. Verwende daher aussagekräftige Namen und eine Beschreibung, die Zweck und Zielgruppe erklärt.

Arbeitsplatzadministrator:innen können auf der Detailseite ihres eigenen Arbeitsplatzes Name, Beschreibung und Dokumentation bearbeiten. Die globale Administration verwaltet zusätzlich Mitgliedschaften, automatischen Beitritt und SSO-Zuweisungen. Nur sie kann einen [Arbeitsplatz mit allen Inhalten endgültig löschen](details.md#arbeitsplatz-löschen).

## Zugehörige MCP-Werkzeuge

`platform_workspaces_list` zeigt ab Stufe **Benutzer:in** die für dich verfügbaren Arbeitsplätze. Mit der Stufe **Globale:r Administrator:in** und aktuellen globalen Administrationsrechten kannst du über `platform_workspace_create` Arbeitsplätze anlegen und über `platform_workspace_delete` einen Arbeitsplatz mit allen Inhalten endgültig löschen. Das Löschen erfordert `confirmDeletion: true`.
