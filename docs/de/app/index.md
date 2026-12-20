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

Unter **Apps** findest du **Dokumentenablagen**, **Datenbanken**, **Transkription** und **Automationen**. Sie ergänzen die Arbeit mit Agenten.

| Dein Vorhaben                                           | Passender Bereich                                     |
| ------------------------------------------------------- | ----------------------------------------------------- |
| Wissen für ein Team bereitstellen                       | [Dokumentenablagen](documents/index.md)               |
| Text innerhalb gespeicherter Dateien finden             | [Volltextsuche](documents/search.md)                  |
| Datensätze in Tabellen bearbeiten und verknüpfen        | [Datenbanken](databases.md)                           |
| Eine vorhandene Audio- oder Videodatei verschriftlichen | [Transkription starten](transcribe/files.md)          |
| Ein Gespräch direkt aufnehmen                           | [Audio aufnehmen](transcribe/aufnahme.md)             |
| Ein Transkript korrigieren oder als SRT exportieren     | [Transkripte bearbeiten](transcribe/transkription.md) |

Eine Dokumentenablage speichert gemeinsame Dateien. Ein Transkriptor definiert, mit welchem Modell und welchen Fachbegriffen Medien verschriftlicht werden. Ein Transkriptor kann auch einer Ablage oder einem Agenten zugeordnet werden; dann werden passende Uploads dort automatisch transkribiert.

Die Verfügbarkeit richtet sich nach deinen Arbeitsplätzen. Wenn ein benötigtes Werkzeug fehlt, prüfe deine [Berechtigungen](../me/permissions.md) oder frage die Arbeitsplatzadministration.

Ab der Rolle **Bearbeiter:in** kannst du mit [Automationen](automation.md) persönliche Chats nach Zeitplan, bei Dateiereignissen oder bei [Änderungen an Tabellenzeilen](automation.md#zeilenereignisse) starten.

Als Arbeitsplatzadministrator:in oder globale:r Administrator:in siehst du zusätzlich **XRAG** zum [Importieren und Exportieren von Paketen](../settings/xrag.md).

## Plattform-MCP und Agentenwerkzeuge

Die Apps-Übersicht ist eine Navigation ohne eigenes Werkzeug. Mit `platform_databases_list` findest du ab Stufe **Benutzer:in** die für dich freigegebenen [Datenbanken](databases.md#plattform-mcp-und-agentenwerkzeuge). Die [Automationswerkzeuge](automation.md#plattform-mcp-und-agentenwerkzeuge) erlauben persönliche Verwaltung ab Zugriffsstufe `editor`; die jeweiligen Anleitungen beschreiben weitere Voraussetzungen.
