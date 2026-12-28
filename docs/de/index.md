---
title: "schorn.ai – Anwenderdokumentation"
description: "Einstieg und Wegweiser zu allen Bereichen der schorn.ai-Web-App."
lang: de
meta:
  app_urls: ["/"]
  required_role: "Angemeldetes Konto für die Startseite. Für einen Chat brauchst du Zugriff auf den Agenten."
  role_scope: "Eigenes Konto"
  prerequisites: "Die Adresse deiner schorn.ai-Instanz und ein eingerichteter Zugang."
  status: "verfügbar"
  last_verified: "2026-12-25"
  source_files:
    [
      "apps/web/app/(settings)/_components/Sidebar.tsx",
      "apps/web/app/(main)/page.tsx",
      "apps/web/app/(main)/_components/DashboardStartPage.tsx",
      "apps/web/app/(settings)/me/start-page/page.tsx",
      "apps/web/app/(main)/_components/Sidebar.tsx",
      "apps/web/app/_components/SidebarFooter.tsx",
      "packages/database/src/config/resolveStartPage.ts",
    ]
---

# schorn.ai – Anwenderdokumentation

Mit schorn.ai arbeitest du mit KI-Agenten, nutzt Dokumente als Wissensbasis und wandelst Audio- oder Videoaufnahmen in Text um. Welche Inhalte du siehst, hängt von deinen Arbeitsplätzen und Berechtigungen ab.

„Arbeitsplatz“ und „Workspace“ bezeichnen denselben Bereich. Frühere Versionen nannten Arbeitsplätze „Organisationen“ und Agenten „Chatbots“.

## Dein erster Ablauf

1. Öffne die Adresse deiner schorn.ai-Instanz und [melde dich an](signin/index.md).
2. Wenn sich ein Chat mit dem passenden Agenten öffnet, kannst du direkt loslegen. Andernfalls wähle unter **Agenten** einen Agenten und klicke auf **Neuer Chat**.
3. [Sende deine erste Nachricht](agent/chat/index.md).
4. Lies die Antwort und prüfe wichtige Angaben anhand der angegebenen Quellen.
5. Öffne das Gespräch später wieder über den [Verlauf](activity/index.md).

Beispiel: „Fasse diesen Text in fünf Stichpunkten zusammen. Nenne anschließend die offenen Fragen.“ Ergänze den Text oder hänge eine passende Datei an.

## Startseite und Navigation

Die Startseite `/` öffnet das Dashboard oder einen neuen Chat mit deinem Standardagenten. Unter [Profil → Startseite](me/start-page.md) siehst du die Systemvorgabe. Wenn die Administration persönliche Startseiten erlaubt, kannst du dort einen eigenen Agenten oder das Dashboard wählen.

Auf dem Dashboard siehst du die Begrüßung, gegebenenfalls einen Willkommenstext deiner Organisation und deine Favoriten. Mit **Standardagent wählen** gelangst du direkt zur persönlichen Auswahl, sofern sie freigegeben ist. Über **Alle Agenten** und **Zu den Apps** öffnest du die vollständigen Übersichten. Die Seitenleiste führt außerdem zu Arbeitsplätzen und Verlauf. Über das Kontomenü erreichst du die Startseite, dein Profil und die Abmeldung.

Auf dem Smartphone schließt sich die Seitenleiste, sobald du zu einer anderen Seite wechselst.

![Seitenleiste mit geöffnetem Aktionsmenü eines favorisierten Agenten](assets/navigation.png)

Die Abbildungen verwenden Beispieldaten. Suche in deiner Instanz nach den in der Anleitung **fett hervorgehobenen Aktionen** und wähle deine eigenen Agenten, Dateien und Arbeitsplätze aus.

## Funktionen nach Bereichen

| Bereich                                     | Was du dort erledigst                                                                  |
| ------------------------------------------- | -------------------------------------------------------------------------------------- |
| [Anmeldung](signin/index.md)                | Mit Passwort oder SSO anmelden, Zugang einrichten                                      |
| [Agenten](agent/index.md)                   | Passende KI-Assistenten finden und ihre Fähigkeiten ansehen                            |
| [Chats](agent/chat/index.md)                | Nachrichten, Dateien, Nachdenken, Stapel und Werkzeugfreigaben nutzen                  |
| [Verlauf](activity/index.md)                | Chats und Transkriptionen wiederfinden und anheften                                    |
| [Apps](app/index.md)                        | Dokumentenablagen, Datenbanken, Transkription und Automationen öffnen                  |
| [Dokumentenablagen](app/documents/index.md) | Dateien organisieren, Inhalte durchsuchen und für Agenten bereitstellen                |
| [Datenbanken](app/databases.md)             | Tabellen gemeinsam bearbeiten und für Agenten freigeben                                |
| [Transkription](app/transcribe/index.md)    | Medien hochladen oder aufnehmen, Transkripte korrigieren und exportieren               |
| [Automationen](app/automation.md)           | Persönliche Chats nach Zeitplan oder bei einem Ereignis starten                        |
| [Arbeitsplätze](workspace/index.md)         | Zusammengehörige Agenten und Apps samt eigener Rolle finden                            |
| [Profil](me/index.md)                       | Name, Profilbild, Sprache und persönliche Darstellung ändern                           |
| [Startseite](me/start-page.md)              | Einen Standardagenten wählen, das Dashboard öffnen oder der Systemvorgabe folgen       |
| [Verbindungen](me/connections.md)           | Persönliche OAuth-Verbindungen ansehen und trennen                                     |
| [Berechtigungen](me/permissions.md)         | Eigene Rollen und die Unterschiede zwischen ihnen verstehen                            |
| [Einstellungen](settings/index.md)          | Konten, Arbeitsplätze, Verbindungen, SSO und XRAG verwalten                            |
| [Cluster](cluster/index.md)                 | Maschinen, Aufgaben und veröffentlichte Artefakte als globale Administration verwalten |
| [Aufgabenstapel](tasks/index.md)            | Hintergrundverarbeitung als Administrator:in beobachten                                |
| [Feedback](feedback/index.md)               | Rückmeldung vorbereiten und Fehlerberichte prüfen                                      |

## Inhalte bereitstellen

Arbeitsplatzadministrator:innen können [Agenten erstellen](agent/new.md), [Dokumentenablagen einrichten](app/documents/new.md), [Datenbanken anlegen](app/databases.md) und [Transkriptoren konfigurieren](app/transcribe/new.md). Für die Verwaltung von Benutzerkonten und Arbeitsplatzzuweisungen ist die globale Rolle Administrator:in erforderlich.

## Hilfe und Nachschlagen

- [Alle Anleitungen](navigation.md): vollständiges Inhaltsverzeichnis einschließlich der Desktop-Begleitprogramme.
- [Fehlerbehebung](hilfe/fehlerbehebung.md): fehlender Zugriff, ausbleibende Antworten, Upload- und Aufnahmeprobleme.
- [Begriffe](hilfe/begriffe.md): Agent, Modell, Rolle, Suchindex und weitere Begriffe.
- [Daten und Freigaben](hilfe/daten-und-freigaben.md): Speicherorte, externe Dienste und Bedeutung des Löschens im Verlauf.
- [Dokumentationsformat](README.md): Hinweise zur Wiederverwendung als Website oder Wissensbasis.

## Zugehörige MCP-Werkzeuge

Ab Stufe **Benutzer:in** kannst du mit `platform_workspaces_list` deine Arbeitsplätze und mit `platform_agents_list` die dort für dich verfügbaren Agenten abrufen. `platform_favorites_get` zeigt deine eigenen Favoriten. Die [Werkzeugübersicht](agent/edit/plattformzugriff.md#zugehörige-werkzeuge) nennt die erforderlichen Rechte für weitere Aktionen.

Ebenfalls ab Stufe **Benutzer:in** liest du mit `platform_start_page_get` die Systemvorgabe und verfügbare Agenten. Erlaubt die Administration persönliche Startseiten, siehst du auch deine eigene Auswahl und kannst sie mit `platform_start_page_update` ändern. Du kannst nur Agenten wählen, auf die du Zugriff hast.
