---
title: "Rollen und Berechtigungen"
description: "Zugriffsrollen, Agentenrollen und Werkzeugfreigaben unterscheiden."
lang: de
meta:
  app_urls: ["/me/permissions"]
  required_role: "Angemeldetes Konto; keine zusätzliche Arbeitsplatzrolle."
  role_scope: "Eigenes Konto und jeweiliger Arbeitsplatz"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-12-24"
  source_files:
    [
      "apps/web/app/(settings)/_components/Sidebar.tsx",
      "apps/web/app/(settings)/settings/workspace/[workspaceId]/_components/WorkspaceEditorPermissions.tsx",
      "apps/web/lib/supabase/getWorkspaceAdminContext.ts",
      "apps/web/app/(settings)/me/permissions/page.tsx",
      "apps/web/lib/hasPermission.ts",
      "apps/web/app/_components/StorageFilePreview.tsx",
      "packages/database/src/storage/requireStorageAccess.ts",
      "packages/database/src/database/requireDatabaseAccess.ts",
      "packages/realtime/src/platform/databaseTools.ts",
      "packages/database/src/database/setTableRowAccess.ts",
      "supabase/migrations/20261221172441_database_row_ownership.sql",
      "supabase/migrations/20261221175316_database_editor_write_protection.sql",
      "supabase/migrations/20261224181306_database_row_access_rules.sql",
      "packages/database/src/database/rowAccess.ts",
      "supabase/migrations/20261221172442_database_admin_access.sql",
      "packages/database/src/user/buildAccessToken.ts",
      "apps/web/app/(settings)/settings/workspace/[workspaceId]/page.tsx",
      "apps/web/app/(settings)/settings/_actions/updatePermission.ts",
      "supabase/migrations/20261010151139_agent_workspace_permissions.sql",
      "supabase/migrations/20261024104106_workspace_visibility_from_jwt.sql",
      "apps/web/app/(main)/app/transcribe/_components/TranscriberIconGroupActions.tsx",
    ]
---

# Rollen und Berechtigungen

Unter **Profil → Berechtigungen** findest du deine Rolle je Arbeitsplatz. Eine Rolle gilt nur für den jeweiligen Arbeitsplatz; globale Administrator:innen haben darüber hinaus Zugriff auf die Verwaltung der Instanz.

## Arbeitsplatzrollen

| Rolle                                                | Aufgaben und Zugriff                                                                                                                                                                         |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nicht berechtigt**                                 | Kein Zugriff auf die Inhalte dieses Arbeitsplatzes.                                                                                                                                          |
| **Benutzer:in** (`user`)                             | Agenten verwenden, eigene Chats und Transkriptionen bearbeiten, Ablagen durchsuchen und freigegebene Tabellenzeilen und Anhänge lesen.                                                       |
| **Bearbeiter:in** (`editor`)                         | Zusätzlich [Dateien verwalten](../app/documents/files.md), Transkripte korrigieren, [Automationen einrichten](../app/automation.md) und Tabellenzeilen nach den geltenden Regeln bearbeiten. |
| **Arbeitsplatzadministrator:in** (`workspace-admin`) | Zusätzlich Agenten, Dokumentenablagen, Datenbanken und Transkriptoren verwalten sowie Name, Beschreibung und Dokumentation des Arbeitsplatzes bearbeiten.                                    |
| **Administrator:in** (`admin`)                       | Alle Arbeitsplätze, Benutzerkonten, Mitgliedschaften, SSO-Zuweisungen, Modelle, XRAG und den Cluster verwalten.                                                                              |

Der [Zeilenzugriff](../app/databases.md#den-zeilenzugriff-festlegen) regelt je Tabelle, welche Zeilen und Anhänge Benutzer:innen und Bearbeiter:innen lesen dürfen und welche Zeilen Bearbeiter:innen anlegen, ändern oder löschen dürfen. Die Arbeitsplatzadministration und die globale Administration können alle Zeilen verwalten und die Regeln ändern. Bei eingeschränkten Tabellen prüft die App bei jedem Lesezugriff, ob die Administrationsrechte noch gelten.

Bei den Rollenangaben in den Metadaten dieser Dokumentation sind höhere Rollen eingeschlossen, sofern kein anderer Geltungsbereich angegeben ist. Eigene Chatdateien benötigen beispielsweise keine Bearbeiterrolle für eine gemeinsame Ablage.

Als Arbeitsplatzadministrator:in öffnest du über **Arbeitsplätze → dein Arbeitsplatz → Bearbeiten** dessen Verwaltung. Dort kannst du Name, Beschreibung und Dokumentation ändern. **Mitgliederverwaltung:** Lokale Rollen, automatischer Beitritt und SSO-Zuweisungen werden ausschließlich von globalen Administrator:innen verwaltet.

Arbeitsplatzadministrator:innen dürfen XRAG-Ressourcen ihrer Arbeitsplätze importieren und exportieren, globale Ressourcen-IDs ändern und persönliche Pakete zusammenstellen. Unter **Modelle** sehen sie öffentliche Informationen zu lokalen und externen Modellen. Lokale Modellarchive können sie einzeln oder zusammen mit weiteren Ressourcen herunterladen. Für neue Arbeitsplätze und jeden Import mit Modell- oder Plattforminhalten sind globale Administratorrechte erforderlich. [Modelle](../settings/models.md) · [XRAG-Import und -Export](../settings/xrag.md).

## Drei verschiedene Bedeutungen von „Rolle“ und „Freigabe“

- **Deine Arbeitsplatzrolle** bestimmt, welche Bereiche und Inhalte du nutzen oder ändern darfst.
- Eine **Agentenrolle** legt Prompt, Modell und Werkzeuge für eine Teilaufgabe der KI fest. Sie verleiht dir keine Benutzerrechte.
- Eine **Werkzeugfreigabe im Chat** erlaubt einen konkreten Aufruf, etwa das Speichern einer Datei. Sie ändert deine Arbeitsplatzrolle ebenfalls nicht.

## Zugriff erhalten oder ändern

Für lokale Konten legt die globale Administration neue Arbeitsplatzzuweisungen unter [Benutzer:innen](../settings/user/details.md) oder [Arbeitsplätze](../settings/workspace/details.md) an. Auch Rollen bestehender lokaler Mitglieder kann ausschließlich die globale Administration ändern. Bei SSO werden Anmeldegruppen und die dafür eingerichteten Zuweisungen verwendet. Ist **Automatisch Benutzer:in** für einen Arbeitsplatz aktiv, erhalten angemeldete Konten dort die Benutzerrolle.

Die angezeigte Rolle aktualisiert sich bei der Erneuerung der Sitzung. Melde dich neu an, wenn die erwartete Rolle noch fehlt, etwa nach einer Änderung der SSO-Zuordnung.

Maßgeblich sind die wirksamen Rollen deiner aktuellen Sitzung. Auch ohne direkte lokale Rollenzuweisung werden Arbeitsplätze aus automatischem Beitritt oder SSO angezeigt; du kannst dort mit der Benutzerrolle neue Agentenchats starten.

Fehlt nach einer SSO-Anmeldung eine Rolle, lass die Gruppenmitgliedschaft beim Anmeldeanbieter und die [SSO-Zuweisung des Arbeitsplatzes](../settings/workspace/details.md#sso-gruppen-zuweisen) prüfen.

## Keine Berechtigungen

Eine leere Liste erklärt, warum keine Agenten oder Apps verfügbar sind. Bitte die Administration um Zugang zu einem benannten Arbeitsplatz. Globale Administrator:innen können bei einer neuen Instanz zunächst einen [Arbeitsplatz anlegen](../settings/workspace/new.md).

Wird eine Aktion trotz passender angezeigter Rolle abgelehnt, notiere die betroffene Ressource und die Fehlermeldung für die Administration. Weitere Schritte stehen unter [Fehlerbehebung](../hilfe/fehlerbehebung.md).

## Zugehörige MCP-Werkzeuge

- `platform_permissions_get` zeigt ab Stufe **Benutzer:in** deine eigenen Berechtigungen und die Werkzeugstufe an.
- `platform_database_table_row_access` ersetzt die [Zugriffsregeln einer Tabelle](../app/databases.md#plattform-mcp-und-agentenwerkzeuge). Dafür brauchst du mindestens die Stufe **Arbeitsplatzadministrator:in** und Administrationsrechte in diesem Arbeitsplatz. Die Änderung kann bestehende Zeilen sichtbar machen.
- `platform_workspace_users` zeigt die Arbeitsplatzrollen der Benutzer:innen an. `platform_user_permission_update` ändert die Mitgliedschaft. Beide Werkzeuge erfordern die Stufe **Globale:r Administrator:in** und globale Administratorrechte.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../agent/edit/plattformzugriff.md).
