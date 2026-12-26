---
title: "Benutzerprofil und Rechte verwalten"
description: "Profil, Reset-Schlüssel und Rechte verwalten oder ein Konto endgültig löschen."
lang: de
meta:
  app_urls: ["/settings/user/[userId]"]
  required_role: "Administrator:in (admin), global."
  role_scope: "Gesamte Instanz und ausgewähltes Konto"
  prerequisites: "Für lokale Rollenzuweisungen: ein vorhandener Arbeitsplatz; SSO-Rollen werden über Gruppenzuordnungen gepflegt."
  status: "verfügbar"
  last_verified: "2026-12-26"
  source_files:
    [
      "apps/web/app/(settings)/settings/user/[userId]/page.tsx",
      "apps/web/app/(settings)/settings/user/[userId]/_components/UserEditorPermissions.tsx",
      "apps/web/app/(settings)/settings/user/[userId]/_components/UserEditorAdmin.tsx",
      "apps/web/app/(settings)/settings/user/[userId]/_components/UserEditPermissionListTablePermissionCell.tsx",
      "apps/web/app/(settings)/settings/user/_actions/deleteUser.ts",
      "apps/web/app/(settings)/settings/user/_components/DeleteUser.tsx",
      "packages/realtime/src/documents/database/accessChanges.ts",
      "packages/database/src/user/deleteUser.ts",
      "supabase/migrations/20261226181747_delete_users_and_workspaces.sql",
      "packages/realtime/src/platform/adminTools.ts",
    ]
---

# Benutzerprofil und Rechte verwalten

Öffne eine Person über **Einstellungen → Benutzer:innen**. Die Detailseite zeigt das Konto und die Reiter **Bearbeiten** und **Berechtigungen**.

## Profil bearbeiten

Unter **Bearbeiten** kannst du ein Profilbild hochladen oder entfernen und Vor- und Nachnamen ändern. Speichere die Namensänderung im zugehörigen Formular. Ein eigenes Avatarbild kann ein vom SSO-Anbieter geliefertes Bild überlagern; nach Entfernen des eigenen Bilds kann wieder das Anbieterbild verwendet werden.

## Reset-Schlüssel neu ausstellen

Globale Administrator:innen können unter **Bearbeiten → Passwort zurücksetzen** für ein bestehendes lokales Konto **Neuen Reset-Schlüssel ausstellen** wählen. Nach der Bestätigung werden frühere, noch unbenutzte Schlüssel ungültig. Der neue Schlüssel ist sieben Tage lang gültig und wird nur in diesem Ergebnis angezeigt. Kopiere ihn und übermittle ihn der Person sicher. Nach dem Schließen oder Verlassen der Seite kann er nicht erneut abgerufen werden; stelle bei Verlust einen weiteren Schlüssel aus.

Es wird **keine E-Mail versendet**. Das bestehende Passwort bleibt bis zur erfolgreichen Einlösung unverändert. Die Person verwendet E-Mail-Adresse, Schlüssel und neues Passwort auf der [Passwort-Reset-Seite](../../signin/reset.md). Ein erfolgreich verwendeter Schlüssel ist nicht erneut verwendbar. Bei SSO-Konten erscheint stattdessen ein Hinweis auf die Passwortverwaltung beim Anmeldeanbieter.

## Arbeitsplatzrollen für lokale Konten

1. Öffne **Berechtigungen**.
2. Suche den gewünschten Arbeitsplatz.
3. Wähle in der Spalte **Berechtigung** die passende Rolle: **Nicht berechtigt**, **Benutzer:in**, **Bearbeiter:in** oder **Arbeitsplatzadministrator:in**.
4. Warte auf die Rückmeldung der Auswahl. Diese Änderung wird direkt gespeichert; dafür gibt es keinen zusätzlichen Gesamt-Speichern-Schritt.
5. Lass die Person ihre Sitzung erneuern oder sich erneut anmelden und unter **Profil → Berechtigungen** kontrollieren.

![Arbeitsplatzzuweisungen mit auswählbarer Berechtigung](../../assets/berechtigungen.png)

Die Bedeutung der Rollen steht unter [Rollen und Berechtigungen](../../me/permissions.md). **Nicht berechtigt** entfernt die direkte Zuweisung; ein automatischer Beitritt oder eine andere wirksame Zuweisung kann trotzdem Zugriff gewähren.

## Globale Administratorrechte

Im Bereich **Administratorrechte** kannst du **Administratorrechte gewähren** oder **Administratorrechte entziehen**. Globale Administrator:innen haben Zugriff auf alle Arbeitsplätze und Einstellungen. Bei solchen Konten wird die einzelne Arbeitsplatzliste zugunsten des globalen Status ausgeblendet.

Änderungen werden bei der nächsten Anmeldung oder Sitzungserneuerung wirksam. Prüfe vor dem Entziehen, dass die Instanz weiterhin von einer zuständigen Person administriert werden kann.

## SSO-Konten

Bei SSO zeigt der Berechtigungsreiter den Hinweis **Die Rechte werden vom SSO Anbieter verwaltet**. Verwende dafür [SSO](../sso.md) und die [Zuweisungen des Arbeitsplatzes](../workspace/details.md). Die Seite bietet für SSO-Konten nicht dieselbe manuelle Rechteverwaltung wie für lokale Konten.

## Konto löschen

Mit globalen Administrationsrechten kannst du das Konto einer anderen Person endgültig löschen. Dein eigenes Konto ist davon ausgenommen.

Das Löschen entfernt das Profil, die Arbeitsplatzzuweisungen, persönliche Automationen und gespeicherte XRAG-Pakete der Person. Auch Chats und Transkriptionen, auf die nur diese Person Zugriff hatte, werden gelöscht. Geteilte Aktivitäten und gemeinsame Arbeitsplatzinhalte einschließlich ihres Änderungsverlaufs bleiben erhalten.

Bei SSO bleibt das Konto beim Anmeldeanbieter bestehen. Soll die Person keinen Zugang mehr bekommen, entziehe ihr dort vor dem Löschen den Zugriff auf schorn.ai.

1. Öffne unter **Einstellungen → Benutzer:innen** das gewünschte Konto.
2. Wähle unten im Reiter **Bearbeiten** die Aktion **Konto löschen**.
3. Prüfe das angezeigte Konto im Dialog. Bestätige mit **Konto löschen**. Dieser Schritt lässt sich nicht rückgängig machen.

Der Realtime-Dienst entfernt die zugehörigen Dateien [im Hintergrund](../../box-admin/index.md#zeitgesteuerte-hintergrundjobs). Das kann nach der Rückkehr zur Benutzerliste noch dauern.

## Zugehörige MCP-Werkzeuge

- `platform_user_get`: Profil und sämtliche Berechtigungen einer Person lesen. Mindeststufe: **Globale:r Administrator:in**.

- `platform_user_name_update`: Profilnamen einer Person ändern. Mindeststufe: **Globale:r Administrator:in**.
- `platform_user_avatar_update`: Profilbild einer anderen Person ändern. Mindeststufe: **Globale:r Administrator:in**.
- `platform_user_admin_update`: Globale Administratorrolle ändern. Mindeststufe: **Globale:r Administrator:in**.
- `platform_user_permission_update`: Arbeitsplatzmitgliedschaft ändern. Mindeststufe: **Globale:r Administrator:in**.
- `platform_user_reset_key`: Einmaligen Reset-Schlüssel neu ausstellen. Mindeststufe: **Globale:r Administrator:in**.
- `platform_user_delete` löscht ein anderes Konto über dessen `userId`. Du brauchst die Stufe **Globale:r Administrator:in** und aktuelle globale Administrationsrechte. Der Aufruf erfordert `confirmDeletion: true`. Interne Agenten fragen auch bei **Automatisch** nach.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).

`platform_user_access_message` erzeugt für globale Administrator:innen die konfigurierte Zugangsmail einschließlich Platzhaltern und Sprach-Fallback. Erforderlich sind Empfängerdaten, Reset-Key, Ablaufzeit und öffentliche Anwendungs-URL; Sprache und Zeitzone sind wählbar. Das Ergebnis ist ein vertraulicher Entwurf ohne Mailversand.
