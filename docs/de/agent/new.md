---
title: "Einen Agenten erstellen"
description: "Einen neuen Agenten mit Arbeitsplatz, Modell und verständlichen Anweisungen einrichten."
lang: de
meta:
  app_urls: ["/agent/new"]
  required_role: "Arbeitsplatzadministrator:in (workspace-admin) oder Administrator:in (admin)."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Verwaltbarer Arbeitsplatz und verfügbares Sprachmodell."
  status: "verfügbar"
  last_verified: "2026-12-19"
  source_files:
    [
      "apps/web/app/(main)/agent/new/page.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditor.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorSettingsWorkspace.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorSettings.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorRoleDatabaseMounts.tsx",
    ]
---

# Einen Agenten erstellen

Du benötigst einen Arbeitsplatz, in dem du Agenten verwalten darfst, und ein verfügbares Sprachmodell. Beginne mit einer klar abgegrenzten Aufgabe; Werkzeuge und zusätzliche Rollen kannst du anschließend ergänzen.

## Schritt für Schritt

1. Öffne **Agenten → Neuer Agent**.
2. Wähle unter **Einstellungen** den **Arbeitsplatz** und ein **Modell**.
3. Vergib einen eindeutigen **Namen** und eine kurze **Beschreibung**. Die **globale ID** für XRAG wird aus dem Namen vorgeschlagen. Du kannst sie vor dem Erstellen überschreiben. Eine eigene Eingabe bleibt bei weiteren Namensänderungen erhalten. Leere das Feld, um den Vorschlag wieder zu verwenden. Wähle bei Bedarf Farbe und Icon.
4. Öffne **Rollen**. Eine erste Rolle ist vorbereitet. Formuliere ihren **Prompt** und bei mehreren Rollen einen verständlichen Namen und einen Hinweis für die Rollenauswahl.
5. Ergänze nur die benötigten [Datenquellen und Werkzeuge](edit/rollen.md).
6. Hinterlege unter **Unterstützung** eine kurze Anleitung und Beispielnachrichten.
7. Prüfe die **Übersicht** und wähle **Erstellen** beziehungsweise **Agent erstellen**.
8. Öffne am gespeicherten Agenten **Neuer Chat** und probiere typische Fragen aus.

## Beispiel für einen ersten Prompt

```text
Du unterstützt unser Team beim Zusammenfassen von Besprechungsnotizen.
Antworte auf Deutsch. Gliedere deine Antwort in Entscheidungen,
offene Fragen und nächste Schritte. Verwende nur die bereitgestellten
Informationen. Nenne fehlende Angaben ausdrücklich und erfinde keine
Verantwortlichen oder Termine.
```

Für Antworten aus einer Dokumentenablage [binde diese in der Rolle ein](edit/dokumentenablagen.md). Nenne im Prompt den dort gewählten Agentenpfad, zum Beispiel `/wissen`.

Soll der Agent Zeilen nachschlagen oder erfassen, [verbinde eine Datenbank oder einzelne Tabellen](edit/rollen.md#datenbank-anbinden). Beschreibe im Prompt, welche Angaben der Agent übernehmen soll und wann er nachfragen muss. Die Berechtigung **Vor Änderungen nachfragen** verlangt für jeden Schreibvorgang eine Freigabe.

## Ergebnis und typische Probleme

Erst mit **Erstellen** werden Agent und globale ID gemeinsam gespeichert. Ist der automatische Vorschlag im Arbeitsplatz belegt, erhält er einen kurzen Zusatz. Ist eine selbst gewählte ID belegt, bleibt der Entwurf geöffnet und du kannst sie ändern.

Nach dem Erstellen öffnet sich die Agentenübersicht. Der Agent gehört zum gewählten Arbeitsplatz und kann von dessen berechtigten Benutzer:innen verwendet werden.

Ist kein Arbeitsplatz auswählbar, fehlt dir die erforderliche Verwaltungsrolle. Fehlt ein Modell, muss die Administration ein passendes bereitstellen. Behalte mindestens eine Rolle mit einem Prompt für die Aufgabe des Agenten.

Weiter: [Editor und Speichern](edit/index.md) · [Modelle und zusätzliche Funktionen](edit/einstellungen.md)

## Zugehöriges MCP-Werkzeug

Mit `platform_agent_create` können Arbeitsplatzadministrator:innen Agenten im verwalteten Arbeitsplatz erstellen. Das optionale Feld `globalId` legt die globale ID fest. Ohne Angabe wird sie aus dem Namen erzeugt. Eine bereits vergebene Wunsch-ID verhindert das Erstellen.

Für Verbindungen in `roles[].databaseMounts` brauchst du Lesezugriff auf die gewählten Datenbanken und Tabellen. Die Schreibrechte der Personen im Chat werden bei der Verwendung geprüft.
