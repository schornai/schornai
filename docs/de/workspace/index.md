---
title: "Arbeitsplätze finden"
description: "Arbeitsplätze durchsuchen, als Favorit markieren und die eigene Rolle erkennen."
lang: de
meta:
  app_urls: ["/workspace"]
  required_role: "Benutzer:in (user) oder höher im jeweiligen Arbeitsplatz."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-10-15"
  source_files:
    [
      "apps/web/app/(main)/workspace/page.tsx",
      "apps/web/app/(main)/workspace/_components/WorkspaceList.tsx",
    ]
---

# Arbeitsplätze finden

Ein **Arbeitsplatz** bündelt Agenten, Dokumentenablagen, [Datenbanken](../app/databases.md) und Transkriptoren, zum Beispiel für ein Team oder ein Fachgebiet. Du kannst in mehreren Arbeitsplätzen unterschiedliche Rollen haben.

## Arbeitsplatz öffnen

1. Wähle **Arbeitsplätze** in der Seitenleiste.
2. Suche nach einem Arbeitsplatz oder wähle ihn in der Übersicht.
3. Öffne ihn über **Arbeitsplatz öffnen**. Die [Detailseite](details.md) zeigt seine Inhalte und deine Rolle.

![Steingraue Arbeitsplatzkarte mit Beschreibung und Aktionen](../assets/arbeitsplatz.png)

## Übersicht anpassen

Unter **Optionen** wechselst du zwischen Kacheln und Tabelle, sortierst nach Namen oder gruppierst nach Favoriten und Anfangsbuchstaben. Mit **Ansicht speichern** behältst du die Einstellung für diese Übersicht; **Zurücksetzen** stellt die Standardansicht her. In der Tabelle findest du auch **Deine Rolle**.

Das Sternsymbol fügt den Arbeitsplatz deinen Favoriten hinzu oder entfernt ihn wieder.

## Leere Übersicht

Bei **Keine Arbeitsplätze** kontrolliere deine [Berechtigungen](../me/permissions.md) und bitte die Administration um eine Zuweisung. Bei **Keine Treffer** entferne zunächst den Suchbegriff.

Neue Arbeitsplätze legt die globale Administration unter [Einstellungen → Arbeitsplätze](../settings/workspace/index.md) an. Bitte sie um eine Zuweisung, wenn ein benötigter Arbeitsplatz fehlt.

## Zugehörige MCP-Werkzeuge

Ab Stufe **Benutzer:in** liefern `platform_workspaces_list` die zugänglichen Arbeitsplätze und `platform_databases_list` die Datenbanken mit Arbeitsplatz-ID. Beide setzen Leserechte voraus. `platform_favorites_get` und `platform_favorites_update` lesen und ändern ab derselben Stufe die eigenen Favoriten. Die [Datenbankwerkzeuge](../app/databases.md#plattform-mcp-und-agentenwerkzeuge) prüfen zusätzlich die Rechte für die jeweilige Aktion.
