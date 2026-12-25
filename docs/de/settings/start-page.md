---
title: "Systemweite Startseite festlegen"
description: "Einen Standardagenten oder das Dashboard vorgeben und persönliche Startseiten erlauben oder sperren."
lang: de
meta:
  app_urls: ["/settings/start-page"]
  required_role: "Administrator:in (admin), global."
  role_scope: "Gesamte Instanz"
  prerequisites: "Für einen Standardagenten muss der Agent bereits angelegt sein."
  status: "verfügbar"
  last_verified: "2026-12-25"
  source_files:
    - "apps/web/app/(main)/page.tsx"
    - "apps/web/app/(settings)/settings/start-page/page.tsx"
    - "apps/web/app/(settings)/settings/start-page/_actions/saveSystemStartPage.ts"
    - "apps/web/app/(settings)/_components/StartPageEditor.tsx"
    - "apps/web/app/_models/getStartPageSettings.ts"
    - "packages/database/src/config/getStartPageSettings.ts"
    - "packages/database/src/config/resolveStartPage.ts"
    - "packages/database/src/config/saveSystemStartPage.ts"
    - "packages/realtime/src/platform/profileTools.ts"
    - "packages/realtime/src/platform/settingsTools.ts"
    - "supabase/migrations/20261225182312_start_page_settings.sql"
---

# Systemweite Startseite festlegen

Als globale:r Administrator:in legst du fest, was sich beim Aufruf der Startseite öffnet. Anfangs zeigt die App das Dashboard und erlaubt eine [persönliche Startseite](../me/start-page.md).

1. Öffne **Einstellungen → Systemweite Startseite**.
2. Wähle **Dashboard** für die Begrüßung und Favoriten oder suche einen Agenten, mit dem sich jeweils ein neuer Chat öffnen soll.
3. Lass **Persönliche Startseite erlauben** eingeschaltet, wenn Benutzer:innen einen eigenen Standardagenten oder das Dashboard wählen dürfen. Schalte die Option aus, um die Vorgabe für alle verbindlich zu machen.
4. Wähle **Speichern**.

Solange die persönliche Auswahl erlaubt ist, betrifft eine geänderte Systemvorgabe nur Konten, die ihr folgen. Bei verbindlicher Vorgabe können Benutzer:innen ihre Auswahl weder im Profil noch über MCP ändern. Bereits gespeicherte persönliche Einstellungen gelten wieder, sobald du die Auswahl erneut erlaubst.

## Zugriff auf den Standardagenten

Die Auswahl eines Agenten ändert keine [Arbeitsplatzberechtigungen](workspace/details.md). Wähle nach Möglichkeit einen Agenten aus einem Arbeitsplatz, auf den alle vorgesehenen Personen Zugriff haben. Gilt die Systemvorgabe für ein Konto, öffnet sich bei fehlendem Zugriff oder gelöschtem Agenten das Dashboard. Das gilt auch bei verbindlicher Vorgabe.

## Zugehörige MCP-Werkzeuge

- `platform_start_page_get` zeigt ab Stufe **Benutzer:in** die Systemvorgabe und die für das Konto verfügbaren Agenten. Ist die persönliche Auswahl erlaubt, siehst du auch deine eigene Einstellung.
- `platform_system_start_page_update` speichert die Systemvorgabe und die Freigabe persönlicher Startseiten. Dafür sind die Stufe **Globale:r Administrator:in** und die globale Administratorrolle erforderlich. Die Auswahl gewährt keine zusätzlichen Zugriffsrechte.
