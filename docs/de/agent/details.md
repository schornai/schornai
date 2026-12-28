---
title: "Fähigkeiten eines Agenten ansehen"
description: "Informationen zu Prompt, Rollen, Modell, Datenquellen und Dokumentation lesen."
lang: de
meta:
  app_urls: ["/agent/[agentId]"]
  required_role: "Benutzer:in (user) oder höher im Arbeitsplatz des Agenten."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Für einen neuen Chat: ein verfügbares Sprachmodell in der Agentenkonfiguration."
  status: "verfügbar"
  last_verified: "2026-12-27"
  source_files:
    [
      "apps/web/app/(main)/agent/_components/AgentInfoToolDelegation.tsx",
      "apps/web/app/(main)/agent/_components/AgentInfoRole.tsx",
      "packages/realtime/src/platform/tools.ts",
      "apps/web/app/(main)/agent/_components/AgentInfoModel.tsx",
      "apps/web/app/_components/ModelContextSize.tsx",
      "apps/web/app/_components/InfoTranscriber.tsx",
      "apps/web/app/(main)/agent/[agentId]/page.tsx",
      "apps/web/app/(main)/agent/_components/AgentInfo.tsx",
      "apps/web/app/(main)/agent/_components/AgentInfoRoleDatabases.tsx",
      "packages/database/src/agent/getAgentDatabases.ts",
      "apps/web/app/(main)/agent/_components/AgentRecommendedMessage.tsx",
    ]
---

# Fähigkeiten eines Agenten ansehen

Über **Infos** öffnest du die Übersicht eines Agenten. Sie hilft dir zu beurteilen, ob der Agent für deine Aufgabe geeignet ist und auf welche Daten er zugreifen kann.

Auf der Infoseite zeigt die Agentenkarte die vollständige Beschreibung. Unter der Karte startest du einen neuen Chat oder änderst die Favoritenmarkierung. Wenn du den Arbeitsplatz administrierst, kannst du den Agenten hier als XRAG exportieren, einem XRAG-Paket hinzufügen, bearbeiten oder nach Bestätigung löschen. Scheitert das Löschen, bleibt der Dialog mit einer Fehlermeldung geöffnet.

## Was die Übersicht erklärt

- **Prompt:** die Anweisungen, nach denen der Agent arbeitet.
- **Rollen:** seine Teilaufgaben und gegebenenfalls abweichende Modelle oder Werkzeuge.
- **Agenten einbinden** zeigt, ob die Rolle [Antworten](chat/index.md#andere-agenten-im-chat) nur innerhalb desselben Arbeitsplatzes oder auch an zugängliche Agenten in anderen Arbeitsplätzen übergeben darf.
- **Dokumentenablagen:** eingebundene Wissensquellen und deren Lese- beziehungsweise Schreibmodus.
- **Datenbanken:** [verbundene Tabellen](edit/rollen.md#datenbank-anbinden) und die jeweiligen Lese- und Schreibregeln.
- **Externe Werkzeuge (MCP)** und **Web-Zugriff:** angebundene Dienste und aktivierte Internetfunktionen.
- **Modell:** das verwendete KI-Modell, gegebenenfalls Kontextgröße und Bildfähigkeiten.
- **Dokumentation** und **Vorschläge:** Hinweise und Beispielnachrichten für die Benutzung.
- **Transkriptor:** Ist ein Transkriptor eingerichtet, siehst du seinen Namen oberhalb der zusätzlichen Funktionen. Klappe den Bereich auf und wähle **Zum Transkriptor**, um seine Infos zu öffnen. Der Link ist nur bei Zugriff auf den Transkriptor verfügbar.
- **Arbeitsplatz:** der organisatorische Bereich, zu dem der Agent gehört.

Klappe die Informationsbereiche auf, um die Verbindungen zu prüfen. Für den Zugriff gelten deine Rechte im jeweiligen Arbeitsplatz. Bei gelöschten oder für dich unzugänglichen Datenbanken und Tabellen erscheint die ID anstelle des Namens. Bei unbekannten Ablagen kann die Arbeitsplatzadministration die Zuordnung und deine Leserechte prüfen.

Bei aufgeklappten Modellinformationen siehst du die hinterlegte Kontextgröße in Tokens,
auch bei externen und abweichenden Rollenmodellen. Fehlt die Größe, erklärt ein
Tooltip: Die automatische Kontextkomprimierung ist dann deaktiviert.
Die Grenze verwalten globale Administrator:innen unter **Modelle**.

## Mit einem Beispiel beginnen

Ein Klick auf eine vorgeschlagene Nachricht öffnet einen neuen Chat und füllt das Eingabefeld mit ihrem Text. Das Feld erhält den Fokus, sodass du den Text bearbeiten oder mit `Enter` senden kannst. Der Vorschlag wird nicht automatisch gesendet.

## Informationen im laufenden Chat

Der Reiter [Info](chat/info.md) bietet die Agenteninformationen auch innerhalb eines Gesprächs. Nach einer Änderung am Agenten zeigt auch dieser Reiter die neuen Einstellungen; frühere Konfigurationen lassen sich hier nicht abrufen.

Zum Ändern der Konfiguration brauchst du die Rolle Arbeitsplatzadministrator:in oder globale Administratorrechte. Details findest du unter [Agent bearbeiten](edit/index.md).

## Zugehörige MCP-Werkzeuge

`platform_agent_get` liest die Agentenkonfiguration einschließlich `roles[].toolDelegation` und `roles[].databaseMounts` (Mindestzugriff **user**, Zugriff auf
den jeweiligen Agenten erforderlich). `platform_models_list` liefert öffentliche
Modellmetadaten einschließlich einer hinterlegten Kontextgröße (Mindestzugriff **user**).
`platform_transcribers_list` listet mit derselben Mindeststufe die für dich zugänglichen Transkriptoren auf.
`platform_databases_list` und `platform_database_read` liefern ab **Benutzer:in** Namen und Tabellenstruktur für Datenbanken, auf die du Lesezugriff hast.
Die Kontextanzeige selbst ist eine Browserfunktion und benötigt kein eigenes Werkzeug.
