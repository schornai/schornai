---
title: "Persönliche Startseite wählen"
description: "Direkt mit einem Standardagenten chatten, das Dashboard öffnen oder der Systemvorgabe folgen."
lang: de
meta:
  app_urls: ["/me/start-page"]
  required_role: "Angemeldetes Konto. Für einen Standardagenten mindestens Benutzer:in in dessen Arbeitsplatz."
  role_scope: "Eigenes Konto"
  prerequisites: "Die globale Administration muss persönliche Startseiten erlauben, damit du deine Auswahl ändern kannst."
  status: "verfügbar"
  last_verified: "2026-12-25"
  source_files:
    - "apps/web/app/(main)/page.tsx"
    - "apps/web/app/(main)/_components/DashboardStartPage.tsx"
    - "apps/web/app/(settings)/_components/Sidebar.tsx"
    - "apps/web/app/(settings)/me/start-page/page.tsx"
    - "apps/web/app/(settings)/me/start-page/_actions/savePersonalStartPage.ts"
    - "apps/web/app/(settings)/_components/StartPageEditor.tsx"
    - "apps/web/app/_models/getStartPageSettings.ts"
    - "packages/database/src/config/getStartPageSettings.ts"
    - "packages/database/src/config/resolveStartPage.ts"
    - "packages/database/src/config/savePersonalStartPage.ts"
    - "packages/realtime/src/platform/profileTools.ts"
    - "supabase/migrations/20261225182312_start_page_settings.sql"
---

# Persönliche Startseite wählen

Wenn du häufig mit demselben Agenten arbeitest, kannst du bei jedem Aufruf der Startseite einen neuen Chat mit ihm öffnen. Bisherige Gespräche findest du im [Verlauf](../activity/index.md).

Öffne **Profil → Startseite**. Wenn persönliche Startseiten erlaubt sind, kommst du vom Dashboard mit **Standardagent wählen** direkt dorthin. Wähle unter **Meine Startseite** eine Option und klicke auf **Speichern**.

| Auswahl                | Was beim nächsten Aufruf der Startseite passiert                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Systemvorgabe**      | Du folgst der [Vorgabe deiner Administration](../settings/start-page.md), auch wenn sie sich später ändert.            |
| **Dashboard**          | Du siehst die Begrüßung und deine Favoriten, auch wenn die Administration einen Standardagenten vorgibt.               |
| **Name eines Agenten** | Ein neuer Chat mit diesem Agenten öffnet sich. Du kannst nach dem Namen des Agenten oder seines Arbeitsplatzes suchen. |

Mit **Zur Startseite** in der Seitenleiste öffnest du die gespeicherte Auswahl. **Zurücksetzen** verwirft ungespeicherte Änderungen. Möchtest du wieder der Systemvorgabe folgen, wähle **Systemvorgabe** und speichere.

## Wenn die Auswahl gesperrt ist oder der Agent fehlt

Legt die Administration die Startseite verbindlich fest, siehst du die Vorgabe im Profil. Deine bisherige Auswahl bleibt gespeichert und gilt wieder, sobald die Administration persönliche Startseiten erlaubt.

Wurde der Standardagent gelöscht oder fehlt dir der Zugriff auf seinen Arbeitsplatz, öffnet sich das Dashboard. Prüfe bei Bedarf deine [Berechtigungen](permissions.md).

## Zugehörige MCP-Werkzeuge

- `platform_start_page_get` zeigt ab Stufe **Benutzer:in** die Systemvorgabe, deine Auswahl und verfügbare Agenten. Bei verbindlicher Vorgabe siehst du als Auswahl die Systemvorgabe. Deine frühere Auswahl bleibt verborgen.
- `platform_start_page_update` speichert ab Stufe **Benutzer:in** die Auswahl für dein eigenes Konto. Persönliche Startseiten müssen zugelassen sein. Für einen Agenten brauchst du Zugriff auf seinen Arbeitsplatz.
