---
title: "Mehrere Nachrichten als Stapel verarbeiten"
description: "Nachrichten vorbereiten, nacheinander ausführen und wartende Einträge pausieren."
lang: de
meta:
  app_urls: ["/agent/[agentId]/[activityId]"]
  required_role: "Benutzer:in (user) oder höher; Zugriff auf das Gespräch."
  role_scope: "Zugängliches Gespräch"
  prerequisites: "Eine Aufgabenliste, die im selben Chat nacheinander bearbeitet werden soll."
  status: "verfügbar"
  last_verified: "2026-12-10"
  source_files:
    [
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatComposeMessageBatch.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatComposeMessageBatchItem.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatComposeMessageSelected.tsx",
    ]
---

# Mehrere Nachrichten als Stapel verarbeiten

Der **Nachrichtenstapel** hilft dir, mehrere Aufgaben in einem Gespräch vorzubereiten. Die Nachrichten werden nacheinander verarbeitet. Spätere Nachrichten können sich auf frühere Antworten in diesem Chat beziehen. Starte für unabhängige Aufgaben separate Chats.

![Nachrichtenstapel mit nummerierten Einträgen](../../assets/chat-stapel.png)

## Einen Stapel vorbereiten

1. Öffne den **Nachrichtenstapel** über das Stapelsymbol an der Eingabe.
2. Wähle **Neue Nachricht** für jeden weiteren Eintrag.
3. Wähle einen Eintrag und bearbeite seinen Text, gegebenenfalls seine Anhänge und Nachdenken-Option.
4. Prüfe die Nummerierung. Die Darstellung zeigt neue Einträge oben; die Nummer hilft dir, die vorgesehene Reihenfolge zu erkennen.
5. Wähle nach dem Hochladen der Anhänge **Stapelverarbeitung starten**. Der Agent wartet bei jedem Eintrag auf die Verarbeitung der zugehörigen Dateien.

Beispiel: erst eine Zusammenfassung erstellen lassen, dann aus dem Ergebnis offene Fragen sammeln und anschließend einen Maßnahmenentwurf formulieren lassen.

## Steuern und anhalten

**Pausieren** hält die wartenden Nachrichten zurück. Während einer laufenden Verarbeitung kannst du einzelne wartende Einträge zwischen wartend und pausiert umschalten. Die bereits laufende Generierung stoppst du getrennt über **Abbrechen**.

Das X an einem Stapeleintrag entfernt diesen vorbereiteten Eintrag. Die Oberfläche bietet hier keine Drag-and-drop-Umsortierung. Kontrolliere deshalb die Reihenfolge vor dem Start.

Mit **Senden** startest du den nächsten vorgesehenen Schritt. Verwende **Stapelverarbeitung starten**, um mehrere vorbereitete Nachrichten nacheinander abzuarbeiten.

Wenn eine Nachricht eine Werkzeugfreigabe auslöst, benötigt der Chat zunächst deine [Entscheidung](freigaben.md), bevor die Verarbeitung weitergehen kann.

## Zugehörige MCP-Werkzeuge

- `platform_chat_drafts`: Nachrichtenstapel lesen. Mindeststufe: **Benutzer:in**.
- `platform_chat_draft_update`: Pausierten Entwurf anlegen, ändern oder entfernen. Mindeststufe: **Benutzer:in**.
- `platform_chat_draft_files`: Anhänge eines pausierten Entwurfs ersetzen. Mindeststufe: **Benutzer:in**.
- `platform_chat_submit_batch`: Pausierte Nachrichten als Stapel absenden, auch während die Anhänge verarbeitet werden. Mindeststufe: **Benutzer:in**.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).

- `platform_chat_draft_state` (ab **Benutzer:in**) – Einen Textentwurf pausieren oder für die Stapelverarbeitung einreihen. Chatteilnahme, nur pausierte oder eingereihte Entwürfe.
