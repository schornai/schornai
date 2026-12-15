---
title: "Darstellung und Farbvorlagen"
description: "Logo, Begrüßungstext und Farbvorlagen der Instanz verwalten."
lang: de
meta:
  app_urls: ["/settings/theme"]
  required_role: "Administrator:in (admin) für den vorgesehenen Verwaltungszugang."
  role_scope: "Instanzweite Darstellung; persönliche Anzeige separat"
  prerequisites: "Keine."
  status: "verifiziert"
  last_verified: "2026-12-15"
  source_files:
    [
      "apps/web/app/(settings)/settings/theme/page.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeEditor.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeLogoEditor.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeWelcomeEditor.tsx",
      "apps/web/app/(settings)/settings/theme/_actions/updateThemeSettings.ts",
      "apps/web/lib/themeEditorSettings.ts",
      "packages/database/src/config/setSystemConfigs.ts",
      "apps/web/app/(settings)/settings/theme/_components/ThemeAccessMessageEditor.tsx",
      "apps/web/lib/accessMessage.ts",
      "apps/web/app/_components/Logo.tsx",
      "apps/web/app/_components/Footer.tsx",
      "apps/web/app/_components/AppColorPicker.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeColorsTab.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeColorEditor.tsx",
      "apps/web/lib/defaultColors.ts",
      "packages/ui/src/lib/app-colors.ts",
      "supabase/migrations/20261020084830_public_theme_settings.sql",
      "packages/database/src/config/saveThemeSettings.ts",
      "packages/database/src/config/themeSettings.ts",
      "packages/realtime/src/platform/settingsTools.ts",
    ]
---

# Darstellung und Farbvorlagen

Unter **Einstellungen → Darstellung** verwalten globale Administrator:innen das Logo, den Begrüßungstext und die Farbvorlagen der Instanz. Die Übersicht zeigt die aktuelle Vorschau. Die Reiter sind direkt verlinkbar: `?view=logos` öffnet **Logo**, `?view=texts` **Text** und `?view=colors` den Farbbereich. Ohne `view` erscheint die Übersicht. Die Browsernavigation **Zurück/Vorwärts** stellt den zuvor gewählten Reiter wieder her. Bei ungespeicherten Änderungen an Logo, Farben oder Texten erscheint neben dem Seitentitel ein Stiftsymbol. Darüber kannst du diese Änderungen nach Bestätigung verwerfen. Während eines Uploads oder Speichervorgangs ist das Verwerfen gesperrt.

## Logo ändern

Wähle im Reiter **Logo** eine Sprache über **Sprache hinzufügen**. Lade mit **Logo hochladen** eine PNG-, JPEG-, WebP-, GIF- oder SVG-Datei mit maximal 5 MB hoch oder ziehe die Datei auf die Karte der gewünschten Sprache. Ergänze bei Bedarf einen Alternativtext. Klicke anschließend auf **Speichern** in der oben haftenden Reiterleiste. Der Upload allein übernimmt das Logo noch nicht dauerhaft.

Das gespeicherte Logo erscheint oben in der Sidebar. Die erste gespeicherte Variante gilt für alle Sprachen; weitere Sprachvarianten ersetzen sie nur in der jeweiligen Sprache. Ohne eigenes Logo erscheint das schorn.ai-Logo. In der Fußzeile bleibt immer das einfarbige Mina-Signet sichtbar. Entferne zum Zurücksetzen die Varianten und speichere erneut.

Logo-Dateien und die Darstellungskonfiguration sind ohne Anmeldung lesbar. Verwende dafür keine vertraulichen Inhalte. Änderungen bleiben globalen Administrator:innen vorbehalten.

## Begrüßungstext und Farbvorlagen

Im Reiter **Text** kannst du den Begrüßungstext mit Vorschau und Sprachvarianten bearbeiten. Im Fußbereich jeder Sprachkarte findest du **Vorschau** zum Ein- und Ausklappen der formatierten Ansicht und **Entfernen** zum Entfernen der Variante. Alle Bereiche verwenden gemeinsam **Speichern** in der Reiterleiste und das Stiftsymbol zum Verwerfen neben dem Seitentitel. Ein Speichervorgang übernimmt Logo, Farben, Begrüßungstext und E-Mail-Vorlagen zusammen.

Im Farbbereich kannst du Vorlagen bearbeiten, hinzufügen, entfernen und umsortieren. Über **Speichern** in der Reiterleiste werden die Änderungen dauerhaft übernommen; du kannst auch die Standardvorlagen wiederherstellen.

![Kobaltblau mit Farbvorschau und Regler für die Deckkraft](../assets/farbvorschau.png)

## Farbauswahl

Für Agenten, Dokumentenablagen, Transkriptoren und Automationen wählst du die Farbe in den Einstellungen des jeweiligen Editors aus. Speichere die Änderung dort.

Die Standardpalette enthält elf Farben. Über **Weitere Farben** blendest du die acht bisherigen Farbtöne ein. Eine bereits gespeicherte Farbe bleibt erhalten. Ist ein früherer Farbton ausgewählt, steht sein Name auch im eingeklappten Zustand neben **Weitere Farben**.

![Standardpalette mit Steingrau und der Schaltfläche Weitere Farben](../assets/farbpalette.png)

Hat die Instanz eigene Farbvorlagen, zeigt die Auswahl nur diese Vorlagen. Ohne festgelegte Farbe erscheint die Ressource in **Steingrau** (`#666666`). Das gilt auch für Arbeitsplätze.

In der Fußzeile öffnet das Mina-Signet [schorn.ai](https://schorn.ai) in einem neuen Tab. Der Link **Dokumentation** neben **Feedback** öffnet die [Anleitungen](https://schorn.ai/docs) ebenfalls in einem neuen Tab.

Den persönlichen **Hell-/Dunkelmodus**, die Übernahme der Betriebssystemeinstellung und die Sprache stellst du im Fußbereich der App um. Dazu brauchst du keine globalen Administratorrechte. Siehe [Profil und persönliche Einstellungen](../me/index.md).

## E-Mail-Vorlage für neue Zugänge

Unter **Text**, direkt nach dem Begrüßungstext, bearbeiten globale Administrator:innen die **E-Mail-Vorlage für neue Zugänge**. Füge eine Sprache hinzu, passe Betreff und Nachricht an und wähle **Speichern** in der Reiterleiste. Die Vorlage wird beim Erstellen einer Zugangsnachricht für ein neues Konto verwendet. Sie versendet keine E-Mail. Jede Sprachvariante erscheint wie der Begrüßungstext in einer Karte mit **Vorschau** und **Entfernen**. Die aufklappbare Vorschau ersetzt Platzhalter durch Beispieldaten.

Ohne eigene Vorlage wird ein deutscher oder englischer Standardtext verwendet. Die aktuelle Sprache bestimmt die Vorlage; fehlt eine passende Variante, gilt die erste gespeicherte Variante. Entferne alle Varianten und speichere, um die Standardtexte wiederherzustellen.

| Platzhalter     | Inhalt                                           |
| --------------- | ------------------------------------------------ |
| `{{firstName}}` | Vorname, sonst leer                              |
| `{{lastName}}`  | Nachname, sonst leer                             |
| `{{fullName}}`  | Vor- und Nachname, sonst leer                    |
| `{{email}}`     | E-Mail-Adresse des neuen Kontos                  |
| `{{resetUrl}}`  | Passwort-Seite der aktuellen Instanz             |
| `{{resetKey}}`  | Einmaliger Passwortschlüssel                     |
| `{{expires}}`   | Ablaufdatum mit Uhrzeit in der aktuellen Sprache |

Die Vorlage ist reiner Text. Bedingungen, Schleifen und HTML werden nicht ausgewertet. Unbekannte Platzhalter verhindern das Speichern. Der Betreff darf höchstens 300 Zeichen ohne Zeilenumbruch enthalten, die Nachricht höchstens 10.000 Zeichen. Verwende eine allgemeine Anrede, wenn Namen nicht immer vorliegen.

## Zugehörige MCP-Werkzeuge

- `platform_theme_get`: Gespeicherte Farben, Logos und Nachrichtenvorlagen lesen. Mindeststufe: **Globale:r Administrator:in**.
- `platform_theme_update`: Theme, Begrüßung und Zugangsvorlagen gemeinsam speichern. Mindeststufe: **Globale:r Administrator:in**.
- `platform_asset_upload`: Profilbild, Logo oder XRAG-Paket bis 10 MiB hochladen. Mindeststufe: **Benutzer:in**.
- `platform_asset_upload_url`: Uploadadresse für Profilbild, Logo oder XRAG-Paket erhalten. Mindeststufe: **Benutzer:in**.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../agent/edit/plattformzugriff.md).

`platform_user_access_message` erzeugt für globale Administrator:innen die konfigurierte Zugangsmail einschließlich Platzhaltern und Sprach-Fallback. Erforderlich sind Empfängerdaten, Reset-Key, Ablaufzeit und öffentliche Anwendungs-URL; Sprache und Zeitzone sind wählbar. Das Ergebnis ist ein vertraulicher Entwurf ohne Mailversand.
