---
title: "Agenten bearbeiten, kopieren und löschen"
description: "Den Agenteneditor bedienen und Änderungen bewusst speichern."
lang: de
meta:
  app_urls: ["/agent/[agentId]/edit"]
  required_role: "Arbeitsplatzadministrator:in (workspace-admin) oder Administrator:in (admin)."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Für Modellwechsel: ein bereitgestelltes Sprachmodell; für externe Dienste deren URL und Zugangsdaten."
  status: "verfügbar"
  last_verified: "2026-12-19"
  source_files:
    [
      "apps/web/app/(main)/agent/_components/AgentEditorOverview.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditor.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorDiscardAllChanges.tsx",
      "apps/web/app/(main)/agent/_actions/deleteAgent.ts",
      "apps/web/app/(main)/agent/_actions/createAgent.ts",
      "apps/web/app/(main)/agent/_actions/updateAgent.ts",
      "packages/database/src/agent/requireDatabaseMounts.ts",
    ]
---

# Agenten bearbeiten, kopieren und löschen

Öffne einen Agenten über das Stiftsymbol **Bearbeiten**. Du bearbeitest damit die gemeinsame Konfiguration dieses Agenten im Arbeitsplatz.

![Agenteneditor mit Übersicht, Rollen, Unterstützung und Einstellungen](../../assets/agent-editor.png)

In der **Übersicht** findest du die Angaben zu Rollen, Unterstützung und Einstellungen in eigenen Abschnitten. Über Titel, Symbol oder Hilfetext öffnest du den jeweiligen Reiter. Rollennamen erscheinen, wenn mehrere Rollen angelegt sind. Am Ende der Übersicht findest du die Aktionen aus dem Agentenmenü zum Speichern, Kopieren und Löschen.

## Bereiche des Editors

| Reiter                             | Inhalt                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| **Übersicht**                      | Zusammenfassung der Konfiguration und Verweise zu den einzelnen Einstellungen   |
| [Rollen](rollen.md)                | Prompts, Rollenauswahl, Modelle pro Rolle und Werkzeuge                         |
| [Unterstützung](unterstuetzung.md) | Dokumentation und vorgeschlagene Nachrichten                                    |
| [Einstellungen](einstellungen.md)  | Name, Beschreibung, Aussehen, Arbeitsplatz, Standardmodell und Zusatzfunktionen |

## Speichern und Verwerfen

Bearbeite die gewünschten Felder und wähle **Speichern** beziehungsweise **Agent speichern**. Der Editor speichert nicht automatisch. Eine Markierung **Bearbeitet** beziehungsweise **Geändert** zeigt Unterschiede zum geladenen Stand.

Rücksetzsymbole an Feldern verwerfen die jeweilige Änderung. **Änderungen verwerfen** setzt nach Bestätigung alle noch nicht gespeicherten Änderungen am Agenten zurück. Prüfe vor dem Verlassen des Editors, ob du speichern oder verwerfen möchtest.

## Als neuen Agenten speichern

Mit **Als neuen Agenten speichern** legst du eine eigenständige Kopie der Konfiguration an. Für das Kopieren oder Verschieben in einen anderen Arbeitsplatz brauchst du Administrationsrechte im Quell- und Zielarbeitsplatz. Gespeicherte [MCP-Header](mcp.md) werden übernommen, ohne ihre Werte anzuzeigen.

Prüfe Namen, Arbeitsplatz, Rollen und Zugriffsrechte. Die Kopie verweist auf dieselben Dokumentenablagen, Dienste und [Datenbanktabellen](rollen.md#datenbank-anbinden) mit den bisherigen Berechtigungen. Zum Speichern brauchst du Lesezugriff auf alle verbundenen Datenbanken und Tabellen. Entferne oder ersetze nicht mehr verfügbare Verbindungen im Reiter **Datenbanken** der jeweiligen Rolle.

## Löschen

Wähle **Agent löschen** und bestätige den Dialog. Das Löschen des Agenten lässt sich in der Oberfläche nicht rückgängig machen. Informiere Personen, die den Agenten verwenden, vor dem Löschen. Soll auch der gespeicherte Gesprächs- und Dateibestand entfernt werden, beauftrage die Betriebsadministration mit dessen Bereinigung.

Teste nach dem Speichern einen neuen Chat mit einer typischen Frage und den benötigten Werkzeugen.

## Zugehörige MCP-Werkzeuge

**Mindeststufe:** Arbeitsplatzadministrator:in. `platform_agent_create`, `platform_agent_update` und `platform_agent_delete` erstellen, ändern und löschen Agenten. `platform_agent_get` und `platform_agents_list` lesen zugängliche Konfigurationen bereits ab Benutzerstufe. Beim Verschieben werden Quell- und Zielarbeitsplatz geprüft.

Beim Erstellen und Aktualisieren werden die Verweise in `roles[].databaseMounts` mit deinen Leserechten geprüft. [Rollen und Verbindungsregeln](rollen.md#datenbank-anbinden) beschreiben die Konfiguration.

Mit `platform_agent_create` und `copyFromAgentId` können Arbeitsplatzadministrator:innen Agenten einschließlich gespeicherter MCP-Zugangsdaten kopieren. Quelle und Ziel erfordern jeweils Administratorrechte im Arbeitsplatz. Rollen- und MCP-IDs sowie URLs müssen für die Übernahme unverändert bleiben; Geheimnisse werden nicht ausgegeben.

Verbindung und gemeinsame Berechtigungsregeln: [Plattformzugriff](../../agent/edit/plattformzugriff.md).
