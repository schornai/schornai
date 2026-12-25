---
title: "Apps"
description: "Dokumentenablagen, Datenbanken, Transkription, Automationen und XRAG öffnen."
lang: de
meta:
  app_urls: ["/app"]
  required_role: "Angemeldetes Konto; Benutzer:in (user) oder höher für die jeweiligen Inhalte."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-12-20"
  source_files: ["apps/web/app/(main)/app/page.tsx"]
---

# Apps

Unter **Apps** findest du die Anwendungen deiner Arbeitsplätze. Deine [Berechtigungen](../me/permissions.md) bestimmen, welche Inhalte du öffnen oder bearbeiten kannst.

| Dein Vorhaben                                                                 | Passender Bereich                                                                     |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Dateien im Team teilen und durchsuchen                                        | [Dokumentenablagen](documents/index.md) und [Volltextsuche](documents/search.md)      |
| Datensätze in Tabellen bearbeiten und verknüpfen                              | [Datenbanken](databases.md)                                                           |
| Eine Aufnahme verschriftlichen                                                | [Datei hochladen](transcribe/files.md) oder [Audio aufnehmen](transcribe/aufnahme.md) |
| Ein Transkript korrigieren oder als SRT exportieren                           | [Transkripte bearbeiten](transcribe/transkription.md)                                 |
| Persönliche Chats nach Zeitplan oder bei Datei- und Zeilenereignissen starten | [Automationen](automation.md)                                                         |
| Inhalte als Paket importieren oder exportieren                                | [XRAG](../settings/xrag.md)                                                           |

Ein [Transkriptor](transcribe/index.md) legt das Modell und die Fachbegriffe für die Verschriftlichung fest. Ist er mit einer Ablage oder einem Agenten verbunden, werden passende Uploads dort automatisch transkribiert.

Für Automationen brauchst du mindestens die Rolle **Bearbeiter:in** im Arbeitsplatz des Agenten. **XRAG** siehst du mit Administrationsrechten für einen Arbeitsplatz oder die gesamte Instanz.

## Plattform-MCP und Agentenwerkzeuge

Die Übersicht dient der Navigation und hat kein eigenes Werkzeug. Mit Leserechten im jeweiligen Arbeitsplatz listen `platform_repositories_list`, `platform_databases_list` und `platform_transcribers_list` ab Stufe **Benutzer:in** die zugänglichen Ablagen, Datenbanken und Transkriptoren auf.

`platform_automations_list` zeigt ab **Bearbeiter:in** die [eigenen Automationen](automation.md#plattform-mcp-und-agentenwerkzeuge). `platform_xrag_saved_package_list` zeigt ab **Arbeitsplatzadministrator:in** die [eigenen XRAG-Pakete](../settings/xrag.md#zugehörige-mcp-werkzeuge). Für beide gilt zusätzlich die entsprechende Arbeitsplatzrolle.
