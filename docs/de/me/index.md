---
title: "Profil und persönliche Einstellungen"
description: "Namen, Profilbild, Sprache, Darstellung, Startseite und Favoriten anpassen."
lang: de
meta:
  app_urls: ["/me", "/me/favorites"]
  required_role: "Angemeldetes Konto; keine zusätzliche Arbeitsplatzrolle."
  role_scope: "Eigenes Konto"
  prerequisites: "Für Passwortänderungen: ein lokales Konto; SSO-Passwörter verwaltet der Identitätsanbieter."
  status: "verfügbar"
  last_verified: "2026-12-25"
  source_files:
    [
      "apps/web/app/(settings)/me/(main)/page.tsx",
      "apps/web/app/(settings)/me/start-page/page.tsx",
      "apps/web/app/(settings)/me/favorites/page.tsx",
      "apps/web/app/(settings)/me/favorites/_components/FavoritesEditor.tsx",
      "apps/web/app/(main)/_components/SidebarFavorites.tsx",
      "apps/web/app/(main)/_components/SidebarFavoriteItem.tsx",
      "apps/web/app/(main)/_components/DashboardFavorites.tsx",
      "apps/web/lib/documentRepositoryFavorite.ts",
      "packages/database/src/config/favoritesSchema.ts",
      "packages/database/src/config/saveFavorites.ts",
      "apps/web/app/(settings)/_components/EditorAvatar.tsx",
      "apps/web/app/_components/Footer.tsx",
      "apps/web/lib/languages.ts",
      "apps/web/i18n.config.ts",
      "apps/web/app/_components/LanguageProvider.tsx",
      "apps/web/app/_components/SidebarPanel.tsx",
      "packages/realtime/src/platform/profileTools.ts",
      "apps/web/lib/htmlSdk/profile.ts",
      "apps/web/app/_components/StorageHtmlSdkApproval.tsx",
      "packages/database/src/user/replaceProfileAvatar.ts",
    ]
---

# Profil und persönliche Einstellungen

Öffne im Kontomenü **Profil**. Hier bearbeitest du deinen Namen und dein Profilbild. Darunter findest du **Startseite**, **Favoriten**, **Berechtigungen** und **Verbindungen**.

Unter [Startseite](start-page.md) siehst du die Systemvorgabe. Wenn die Administration eine eigene Auswahl erlaubt, kannst du dort einen Standardagenten oder das Dashboard wählen.

![Profilbild mit Upload- und Entfernen-Aktionen](../assets/profil.png)

## Name ändern

1. Trage **Vorname** und **Nachname** ein.
2. Wähle **Speichern**.
3. Mit **Zurücksetzen** verwirfst du die noch nicht gespeicherten Änderungen dieses Formulars.

## Profilbild ändern

Wähle **Bild hochladen** und eine passende Bilddatei. Das hochgeladene eigene Bild wird als Avatar verwendet. Über **Bild entfernen** und die anschließende Bestätigung entfernst du dieses Bild. Bei einem SSO-Konto kann anschließend wieder das vom Anbieter bereitgestellte Bild erscheinen; ohne Bild verwendet die App eine Ersatzdarstellung.

## Sprache und Hell-/Dunkelmodus

Im Fußbereich der App wählst du die Sprache über das Sprachsymbol. Zur Verfügung stehen alle 24 EU-Amtssprachen: Bulgarisch, Dänisch, Deutsch, Englisch, Estnisch, Finnisch, Französisch, Griechisch, Irisch, Italienisch, Kroatisch, Lettisch, Litauisch, Maltesisch, Niederländisch, Polnisch, Portugiesisch, Rumänisch, Schwedisch, Slowakisch, Slowenisch, Spanisch, Tschechisch und Ungarisch. Zusätzlich gibt es **Ukrainisch** und **Arabisch**. Die Auswahl zeigt die Sprachen in ihrer jeweiligen Eigenbezeichnung. Arabisch verwendet die Schreibrichtung von rechts nach links; die Seitenleiste und die mobile Navigation öffnen sich rechts. Die Auswahl wird in diesem Browser gespeichert und ist bereits auf der Anmeldeseite verfügbar.

Fehlt ein Text in der gewählten Sprache, zeigt die App ihn auf Englisch an. Die Sprachwahl lässt eigene Inhalte wie Agentenanweisungen, Chatnachrichten und Dokumente unverändert.

Daneben wählst du **Hell**, **Dunkel** oder die Einstellung des Betriebssystems. Diese persönliche Anzeigeauswahl ist von der administrativen [Darstellung](../settings/theme.md) getrennt.

## Favoriten und Ansichten

![Favorisierter Agent auf dem Dashboard](../assets/favoriten.png)

Markiere Agenten, Dokumentenablagen, Datenbanken, Transkriptoren, Automationen oder Arbeitsplätze über das Sternsymbol als Favorit. Die markierten Inhalte findest du auf dem Dashboard und in der Favoriten-Navigation, solange du Zugriff darauf hast.

In einer Dokumentenablage kannst du auch [Dateien und Ordner als Favoriten speichern](../app/documents/files.md#dateien-und-ordner-als-favoriten-speichern). Bei HTML-Dateien siehst du den beim Hinzufügen gespeicherten Seitentitel, sofern er verfügbar ist. Unter dem Namen stehen die Ablage und der übergeordnete Pfad. So kannst du gleichnamige Einträge unterscheiden und einzeln verschieben oder entfernen.

In der geöffneten Seitenleiste rufst du über das Typsymbol rechts neben einem Favoriten dessen Aktionen auf. Bei einem Agenten kannst du einen Chat starten, den Favoriten entfernen oder die Infos öffnen. Wer den Arbeitsplatz administriert, kann hier auch den Agenten bearbeiten. Ein Klick auf den Namen startet direkt einen Chat.

Über den Bearbeiten-Button neben **Favoriten** in der Seitenleiste oder unter **Profil → Favoriten** (`/me/favorites`) verschiebst du Einträge am Griff per Drag-and-drop. Über das **Favorit-entfernen-Symbol** entfernst du die Markierung direkt aus dem Entwurf, nicht den Inhalt. Bis zum Speichern kannst du sie mit **Zurücksetzen** wiederherstellen. Auch nicht mehr verfügbare Einträge kannst du entfernen. Der Schalter **In der Seitenleiste anzeigen** blendet die gesamte Favoritengruppe ein oder aus; die Dashboard-Favoriten bleiben sichtbar. Mit **Speichern** übernimmst du alle Änderungen, mit **Zurücksetzen** verwirfst du den Entwurf.

In Listen passt du über **Optionen** die Sortierung, Gruppierung und Ansicht an. **Ansicht speichern** speichert die Auswahl für die jeweilige Übersicht.

Für Zugriffsfragen öffne [Berechtigungen](permissions.md). Ein Passwort änderst du über den vorgesehenen [Reset-Ablauf](../signin/reset.md), bei SSO über deinen Anmeldeanbieter.

## Profildaten in einer HTML-Vorschau freigeben

Wenn eine [HTML-Vorschau](../app/documents/sdk.md#eigenes-profil-lesen) Profildaten anfordert, prüfe die angezeigten Felder. Du kannst den Lesezugriff ablehnen oder für die aktuelle Vorschau erlauben. Die Zugriffe siehst du im [SDK-Protokoll](../app/documents/sdk.md#sdk-protokoll-öffnen).

## Zugehörige MCP-Werkzeuge

- `platform_start_page_get` zeigt ab Stufe **Benutzer:in** die Systemvorgabe und die verfügbaren Agenten. Ist die persönliche Auswahl erlaubt, siehst du auch deine eigene Einstellung und kannst sie mit `platform_start_page_update` ändern. Für den gewählten Agenten brauchst du Zugriffsrechte.
- `platform_favorites_get` liest ab **Benutzer:in** die Favoriten deines eigenen Kontos und ihre Sichtbarkeit in der Seitenleiste. Der gespeicherte HTML-Titel `fileTitle` ist schreibgeschützt.
- `platform_favorites_update` ersetzt ab **Benutzer:in** die Favoritenliste deines eigenen Kontos einschließlich Reihenfolge und Sichtbarkeit in der Seitenleiste. Weggelassene Einträge werden entfernt. Verwende pro Ablage und Pfad nur einen Eintrag mit der Ablage-ID und entweder `filePath` oder `folderPath`. Ohne beide Felder öffnet der Favorit das Hauptverzeichnis. Favoriten gewähren keinen Zugriff auf die Inhalte. Automationen bleiben auf ihre Eigentümer mit Editorzugriff beschränkt.
- `platform_view_preferences_get` und `platform_view_preferences_update` lesen oder ändern ab Stufe **Benutzer:in** deine eigene Ansicht je Liste oder Datenbanktabelle.
- `platform_profile_get`: Eigenes Profil und Anmeldemethode lesen. Mindeststufe: **Benutzer:in**.
- `platform_profile_name_update`: Eigenen Profilnamen ändern. Mindeststufe: **Benutzer:in**.
- `platform_profile_avatar_update`: Eigenes Profilbild setzen oder zurücksetzen. Mindeststufe: **Benutzer:in**.
- `platform_profile_password_reset`: Eigenes Passwort mit gültigem Reset-Schlüssel setzen. Mindeststufe: **Benutzer:in**.
- `platform_asset_upload`: Profilbild, Logo oder XRAG-Paket bis 10 MiB hochladen. Mindeststufe: **Benutzer:in**.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../agent/edit/plattformzugriff.md).
