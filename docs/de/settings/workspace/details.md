---
title: "Arbeitsplatzbeschreibung und Mitgliedschaften verwalten"
description: "Arbeitsplatzdaten und Mitgliedschaften verwalten oder den Arbeitsplatz mit allen Inhalten löschen."
lang: de
meta:
  app_urls: ["/settings/workspace/[workspaceId]"]
  required_role: "Arbeitsplatzadministrator:in (workspace-admin) im ausgewählten Arbeitsplatz oder global Administrator:in (admin)."
  role_scope: "Beschreibung und Dokumentation im ausgewählten Arbeitsplatz. Mitgliedschaften, automatischer Beitritt, SSO-Zuweisungen und Löschen nur für globale Administrator:innen."
  prerequisites: "Für lokale Mitgliedschaften: bestehende Benutzerkonten; für SSO-Zuweisungen: die Gruppennamen des Identitätsanbieters."
  status: "verfügbar"
  last_verified: "2026-12-26"
  source_files:
    [
      "apps/web/app/(settings)/settings/workspace/[workspaceId]/page.tsx",
      "apps/web/app/(settings)/settings/workspace/[workspaceId]/_components/WorkspaceEditorPermissions.tsx",
      "apps/web/app/(settings)/settings/_actions/updatePermission.ts",
      "apps/web/app/(settings)/settings/workspace/_actions/updateAutoJoin.ts",
      "apps/web/app/(settings)/settings/workspace/_actions/deleteWorkspace.ts",
      "apps/web/app/(settings)/settings/workspace/_components/DeleteWorkspace.tsx",
      "packages/realtime/src/documents/database/accessChanges.ts",
      "packages/database/src/workspace/deleteWorkspace.ts",
      "supabase/migrations/20261226181747_delete_users_and_workspaces.sql",
      "packages/realtime/src/platform/adminTools.ts",
      "apps/web/app/(settings)/settings/workspace/_actions/updateSSOMapping.ts",
      "packages/database/src/workspace/updateWorkspaceSSOMapping.ts",
      "packages/database/src/user/buildAccessToken.ts",
    ]
---

# Arbeitsplatzbeschreibung und Mitgliedschaften verwalten

Arbeitsplatzadministrator:innen können im eigenen Arbeitsplatz die Reiter **Bearbeiten** und **Dokumentation** öffnen. Nur globale Administrator:innen sehen zusätzlich **Berechtigungen**, **SSO Zuweisungen** und den Schalter für den automatischen Beitritt. Speichere Änderungen jeweils im betroffenen Formular.

## Beschreibung und automatischer Beitritt

Unter **Bearbeiten** änderst du Name und Beschreibung und wählst **Speichern**. **Zurücksetzen** verwirft die noch nicht gespeicherten Änderungen.

Nur globale Administrator:innen können **Automatisch Benutzer:in** ändern. Diese Einstellung gewährt allen Konten, die sich an dieser Instanz anmelden können, die Benutzerrolle in diesem Arbeitsplatz. Der Schalter speichert seine Änderung unmittelbar. Aktiviere ihn nur für Inhalte, die diesem gesamten Personenkreis zugänglich sein sollen. Bestehende höhere Zuweisungen werden dadurch nicht zu niedrigeren Rollen.

## Dokumentation

Unter **Dokumentation** hinterlegst du eine ausführlichere Beschreibung in Markdown und speicherst sie. Sie erscheint auf der [Arbeitsplatzseite](../../workspace/details.md) für Anwender:innen. Nenne dort beispielsweise Zuständigkeiten, geeignete Anwendungen und Regeln zur Verwendung der bereitgestellten Unterlagen.

## Lokale Berechtigungen

Nur globale Administrator:innen können lokale Mitgliedschaften hinzufügen, ändern oder entfernen. Unter **Berechtigungen** sehen sie die lokalen Konten, auch wenn diese dem Arbeitsplatz noch nicht zugeordnet sind. Wähle die gewünschte Arbeitsplatzrolle in der Tabelle; die Auswahl wird direkt gespeichert. Mit **Nicht berechtigt** entfernst du die direkte Rollenzuweisung. Über den Kontonamen öffnest du die [Benutzer-Detailseite](../user/details.md).

Arbeitsplatzadministrator:innen haben keinen Zugriff auf diese Mitgliederverwaltung. Für Änderungen wenden sie sich an die globale Administration. Das gilt auch beim direkten Aufruf einer Verwaltungsaktion.

Die Rollen von SSO-Konten verwaltest du über die Gruppenzuweisungen im nächsten Abschnitt.

## SSO-Gruppen zuweisen

Nur globale Administrator:innen können SSO-Gruppen zuweisen. Unter **SSO Zuweisungen** stehen Felder für Gruppen der Benutzer:innen, Bearbeiter:innen und Arbeitsplatzadministrator:innen. Verwende die exakten vom Anbieter gelieferten Gruppennamen. Speichere die Zuordnung und prüfe die wirksame Rolle nach einer erneuten Anmeldung.

![SSO-Gruppenzuweisungen für einen Arbeitsplatz](../../assets/arbeitsplatz-sso.png)

Alle drei Gruppenfelder werden beim Aufbau der Sitzung ausgewertet. Treffen mehrere Gruppen, direkte Rollenzuweisungen oder SSO-Overrides zusammen, gilt je Arbeitsplatz die höchste Rolle: **Arbeitsplatzadministrator:in > Bearbeiter:in > Benutzer:in**. Die Reihenfolge der Gruppen verändert das Ergebnis nicht. Eine Arbeitsplatzadministratorgruppe gilt nur für die zugeordneten Arbeitsplätze und verleiht keine globalen Administratorrechte.

Lass betroffene Personen nach Änderungen an Gruppen oder Zuordnungen erneut anmelden und ihre Rolle unter **Profil → Berechtigungen** prüfen. Bis zur Anmeldung oder Sitzungserneuerung kann die bisherige Rolle weiter gelten.

Auch nach dem Entfernen einer direkten lokalen Rolle kann über **Automatisch Benutzer:in** oder SSO weiter Zugriff bestehen. Prüfe deshalb die tatsächlich angezeigten [Berechtigungen](../../me/permissions.md) mit dem betroffenen Konto.

## Arbeitsplatz löschen

Nur globale Administrator:innen können einen Arbeitsplatz löschen. **Alle Inhalte gehen für alle Mitglieder endgültig verloren.** Dazu gehören Agenten, Dokumentenablagen mit ihren Dateien, Datenbanken und Transkriptoren. Die zugehörigen Chats und Transkriptionen verschwinden aus den Verläufen aller Beteiligten. Auch die Mitgliedschaften entfallen.

Auch persönliche [Automationen](../../app/automation.md) werden gelöscht, wenn sie einen Agenten dieses Arbeitsplatzes verwenden oder auf Änderungen in seinen Ablagen oder Tabellen reagieren. Das kann Automationen betreffen, deren Agent in einem anderen Arbeitsplatz liegt.

Während eines [XRAG-Imports](../xrag.md#xrag-importieren) in diesen Arbeitsplatz ist das Löschen gesperrt. Warte, bis der Import oder die Wiederherstellung nach einem Importfehler abgeschlossen ist.

1. Öffne unter **Einstellungen → Arbeitsplätze** den betreffenden Arbeitsplatz.
2. Wähle unten im Reiter **Bearbeiten** die Aktion **Arbeitsplatz löschen**.
3. Prüfe den Namen im Dialog. Bestätige mit **Arbeitsplatz löschen**. Der Arbeitsplatz lässt sich danach nicht wiederherstellen.

Der Realtime-Dienst bereinigt Dateien und Verläufe [im Hintergrund](../../box-admin/index.md#zeitgesteuerte-hintergrundjobs). Bis dahin können noch einzelne Einträge im Verlauf stehen.

## Zugehörige MCP-Werkzeuge

- `platform_workspace_users`: Benutzerverzeichnis mit Arbeitsplatzrollen lesen. Mindeststufe: **Globale:r Administrator:in**.
- `platform_workspace_update`: Arbeitsplatzname und Beschreibung ändern. Mindeststufe: **Arbeitsplatzadministrator:in**.
- `platform_workspace_autojoin_update`: Automatischen Beitritt zum Arbeitsplatz einstellen. Mindeststufe: **Globale:r Administrator:in**.
- `platform_workspace_sso_mapping_update`: SAML-Gruppen auf Arbeitsplatzrollen abbilden. Mindeststufe: **Globale:r Administrator:in**.
- `platform_workspace_documentation_update`: Arbeitsplatzdokumentation ändern. Mindeststufe: **Arbeitsplatzadministrator:in**.
- `platform_workspace_delete` löscht den Arbeitsplatz mit der angegebenen `workspaceId` samt allen Inhalten. Du brauchst die Stufe **Globale:r Administrator:in** und aktuelle globale Administrationsrechte. Der Aufruf erfordert `confirmDeletion: true` und ist während eines laufenden XRAG-Imports gesperrt. Interne Agenten fragen auch bei **Automatisch** nach.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).
