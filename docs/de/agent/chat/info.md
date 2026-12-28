---
title: "Agenteninformationen im Gespräch"
description: "Im laufenden Chat Modell, Rollen, Werkzeuge und Dokumentation nachschlagen."
lang: de
meta:
  app_urls:
    [
      "/agent/[agentId]/[activityId]/info",
      "/agent/[agentId]/[activityId]/documentation",
    ]
  required_role: "Benutzer:in (user) oder höher; Zugriff auf den Agenten und das Gespräch."
  role_scope: "Arbeitsplatz des Agenten und zugängliches Gespräch"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-12-25"
  source_files:
    [
      "apps/web/app/(main)/agent/_components/AgentInfoToolDelegation.tsx",
      "apps/web/app/(main)/agent/_components/AgentInfoRole.tsx",
      "packages/realtime/src/platform/tools.ts",
      "apps/web/app/_components/InfoTranscriber.tsx",
      "apps/web/app/(main)/agent/_components/AgentInfoModel.tsx",
      "apps/web/app/(main)/agent/_components/AgentInfoRoleDatabases.tsx",
      "packages/database/src/agent/getAgentDatabases.ts",
      "apps/web/app/_components/ModelContextSize.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/info/page.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/documentation/page.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/TabsChat.tsx",
    ]
---

# Agenteninformationen im Gespräch

Wähle im Gespräch den Reiter **Info**, wenn du wissen möchtest, mit welchem Agenten du arbeitest. Dort findest du die vollständige Agentenbeschreibung, die aktuelle Übersicht und die hinterlegte Dokumentation.

Klappe die Informationsbereiche auf, um Modell, Prompt, Rollen, Datenquellen und Werkzeuge zu prüfen. Bei [verbundenen Tabellen](../edit/rollen.md#datenbank-anbinden) siehst du auch, ob Änderungen eine [Freigabe im Chat](freigaben.md#datenbankzeilen) erfordern. Ist ein Transkriptor eingerichtet und für dich zugänglich, führt **Zum Transkriptor** zu seinen Infos. Die [Agentenübersicht](../details.md) erklärt die einzelnen Angaben.

**Dokumentation** steht zwischen **Dateien** und **Info**, wenn beim Agenten ein Dokumentationstext hinterlegt ist. Der Reiter zeigt den vollständigen Text mit Markdown-Formatierung. Bei fehlender oder nur aus Leerraum bestehender Dokumentation erscheint er nicht; die direkte Dokumentationsadresse liefert dann „Nicht gefunden“.

Der Reiter **Info** bleibt beim Hauptagenten. Unter **Agenten einbinden** siehst du, ob eine Rolle andere Agenten im selben Arbeitsplatz oder alle für dich zugänglichen Agenten einbinden kann. Die Details des übernehmenden Agenten öffnest du [direkt an der Übergabe im Chat](index.md#andere-agenten-im-chat).

Über **Chat** kehrst du in dasselbe Gespräch zurück. **Dateien** öffnet dessen Dateien. Ein Bearbeitungslink führt zur gemeinsamen Agentenkonfiguration und benötigt die Rolle Arbeitsplatzadministrator:in oder globale Administratorrechte.

Die angezeigten Informationen spiegeln die aktuelle Konfiguration wider. Wurde der Agent zwischenzeitlich geändert, müssen sie nicht den Einstellungen einer früheren Antwort entsprechen. Für die konkrete Antwort sind zusätzlich die darin angezeigten Werkzeugaufrufe und Quellen wichtig.

Bei aufgeklappten Modellinformationen siehst du die hinterlegte Kontextgröße in Tokens,
auch bei externen und abweichenden Rollenmodellen. Fehlt die Größe, erklärt ein
Tooltip: Die automatische Kontextkomprimierung ist dann deaktiviert.
Die Grenze verwalten globale Administrator:innen unter **Modelle**.

## Zugehörige MCP-Werkzeuge

Mit `platform_agent_get` liest du die aktuelle Konfiguration einschließlich `documentation`, `roles[].databaseMounts` und `roles[].toolDelegation`. Du brauchst mindestens die Stufe **Benutzer:in** und Zugriff auf den Agenten. Die Navigation zwischen Reitern ist eine Browserfunktion.

`platform_databases_list` und `platform_database_read` liefern ab **Benutzer:in** Namen und Tabellenstruktur der zugänglichen Datenbanken. Dafür brauchst du Lesezugriff im jeweiligen Arbeitsplatz.
