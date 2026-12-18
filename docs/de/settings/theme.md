---
title: "Darstellung und Farbvorlagen"
description: "Logo, Texte, Farbvorlagen und das Design der Web-App verwalten."
lang: de
meta:
  app_urls: ["/settings/theme"]
  required_role: "Administrator:in (admin) für den vorgesehenen Verwaltungszugang."
  role_scope: "Instanzweite Darstellung; persönliche Anzeige separat"
  prerequisites: "Keine."
  status: "verifiziert"
  last_verified: "2026-12-16"
  source_files:
    [
      "apps/web/app/(settings)/settings/theme/page.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeEditor.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeOverview.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeDesignTab.tsx",
      "apps/web/app/_models/systemConfigTheme.ts",
      "apps/web/app/layout.tsx",
      "apps/web/lib/themeDesign.ts",
      "packages/database/src/config/theme.ts",
      "packages/database/src/config/themeDesign.ts",
      "packages/ui/src/styles/fonts.css",
      "packages/ui/src/styles/root.css",
      "apps/web/app/(settings)/settings/theme/_components/ThemeLogoEditor.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeLogosTab.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeLanguageAdd.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeLanguageHeader.tsx",
      "apps/web/lib/themeLanguages.ts",
      "packages/database/src/config/themeEditorSettings.ts",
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

Unter **Einstellungen → Darstellung** verwalten globale Administrator:innen Logo, Texte, Farbvorlagen und das Design für die gesamte Instanz. Die Übersicht zeigt die aktuelle Vorschau. Mit `?view=logos`, `?view=texts`, `?view=colors` oder `?view=design` öffnest du den jeweiligen Reiter direkt. Ohne `view` erscheint die Übersicht. Die Browsernavigation **Zurück/Vorwärts** stellt den zuvor gewählten Reiter wieder her. Bei ungespeicherten Änderungen erscheint neben dem Seitentitel ein Stiftsymbol. Darüber kannst du diese Änderungen nach Bestätigung verwerfen. Während eines Uploads oder Speichervorgangs ist das Verwerfen gesperrt.

## Standardsprache wählen

Für Logo, Begrüßungstext und E-Mail-Vorlage wählst du den Standard jeweils separat. Anfangs ist die erste Variante der Standard. Klicke oben rechts auf den leeren Stern der gewünschten Sprachkarte und anschließend auf **Speichern**. Die gewählte Variante rückt nach oben und trägt einen gefüllten Stern. Bei einer neuen Variante musst du zuerst das Logo hochladen, den Text eingeben oder Betreff und Nachricht ausfüllen.

Der Standard gilt für Sprachen ohne eigene Variante. Hast du etwa einen deutschen und einen englischen Begrüßungstext und markierst Englisch mit dem Stern, bleibt der deutsche Text für Deutsch erhalten. Auf Französisch erscheint der englische Text, bis du einen französischen hinterlegst.

Entfernst du die mit dem Stern markierte Variante, wird die erste verbleibende Variante zum Standard. Solange du noch nicht gespeichert hast, kannst du die Änderung über das Stiftsymbol verwerfen.

## Logo ändern

Klicke im Reiter **Logo** auf **Logo hinzufügen**, wähle die Sprache und bestätige mit **Hinzufügen**. Lade mit **Logo hochladen** eine PNG-, JPEG-, WebP-, GIF- oder SVG-Datei mit maximal 5 MB hoch oder ziehe die Datei auf die Karte der gewünschten Sprache. Ergänze bei Bedarf einen Alternativtext. Klicke anschließend auf **Speichern** in der oben haftenden Reiterleiste. Der Upload allein übernimmt das Logo noch nicht dauerhaft.

Über **Sprachvariante hinzufügen** kannst du für eine weitere Sprache ein eigenes Logo hochladen. Oben in der Sidebar erscheint das Logo der aktuellen Sprache oder das mit dem Stern markierte Logo. Ohne eigene Logos erscheint das schorn.ai-Logo. In der Fußzeile bleibt immer das einfarbige Mina-Signet sichtbar. Entferne zum Zurücksetzen die Varianten und speichere erneut.

Logo-Dateien und die Darstellungskonfiguration sind ohne Anmeldung lesbar. Verwende dafür keine vertraulichen Inhalte. Änderungen bleiben globalen Administrator:innen vorbehalten.

## Begrüßungstext und Farbvorlagen

Klicke im Reiter **Text** unter **Willkommenstext** auf **Text hinzufügen** und wähle die Sprache. Für weitere Sprachen wählst du **Sprachvariante hinzufügen**. Im Fußbereich jeder Sprachkarte findest du **Vorschau** zum Ein- und Ausklappen der formatierten Ansicht und **Entfernen** zum Entfernen der Variante. Alle Bereiche verwenden gemeinsam **Speichern** in der Reiterleiste und das Stiftsymbol zum Verwerfen neben dem Seitentitel. Ein Speichervorgang übernimmt Logo, Farben, Begrüßungstext, E-Mail-Vorlagen und Design zusammen.

Im Farbbereich kannst du Vorlagen bearbeiten, hinzufügen, entfernen und umsortieren. Über **Speichern** in der Reiterleiste werden die Änderungen dauerhaft übernommen; du kannst auch die Standardvorlagen wiederherstellen.

![Kobaltblau mit Farbvorschau und Regler für die Deckkraft](../assets/farbvorschau.png)

## Farbauswahl

Für Agenten, Dokumentenablagen, Transkriptoren und Automationen wählst du die Farbe in den Einstellungen des jeweiligen Editors aus. Speichere die Änderung dort.

Die Standardpalette enthält elf Farben. Über **Weitere Farben** blendest du die acht bisherigen Farbtöne ein. Eine bereits gespeicherte Farbe bleibt erhalten. Ist ein früherer Farbton ausgewählt, steht sein Name auch im eingeklappten Zustand neben **Weitere Farben**.

![Standardpalette mit Steingrau und der Schaltfläche Weitere Farben](../assets/farbpalette.png)

Hat die Instanz eigene Farbvorlagen, zeigt die Auswahl nur diese Vorlagen. Ohne festgelegte Farbe erscheint die Ressource in **Steingrau** (`#666666`). Das gilt auch für Arbeitsplätze.

In der Fußzeile öffnet das Mina-Signet [schorn.ai](https://schorn.ai) in einem neuen Tab. Der Link **Dokumentation** neben **Feedback** öffnet die [Anleitungen](https://schorn.ai/docs) ebenfalls in einem neuen Tab.

Den persönlichen **Hell-/Dunkelmodus**, die Übernahme der Betriebssystemeinstellung und die Sprache stellst du im Fußbereich der App um. Dazu brauchst du keine globalen Administratorrechte. Siehe [Profil und persönliche Einstellungen](../me/index.md).

## Design anpassen

Öffne **Einstellungen → Darstellung → Design**. Wähle eine Vorlage oder passe einzelne Werte an. Die **Live-Vorschau** zeigt den hellen und dunklen Modus nebeneinander bzw. untereinander. Bis du speicherst, siehst nur du diese Änderungen in der Vorschau.

![Designvorlage Nature mit fünf Einstellungen und der Vorschau in beiden Modi](../assets/theme-design.png)

| Einstellung                   | Auswahl und Wirkung                                                                                                                                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Primärfarbe**               | Wähle einen Farbpunkt, öffne die Farbauswahl oder gib einen Hex-Wert wie `#184bf5` ein. Die App leitet daraus unter anderem die Schriftfarbe auf primären Schaltflächen, Interaktionsfarben, Fokusrahmen und die Variante für den Dunkelmodus ab. |
| **Grundfarbe**                | Neutral, Slate, Gray, Zinc oder Stone bestimmen die Grautöne für Flächen, Texte und Rahmen.                                                                                                                                                       |
| **Eckenradius**               | 0, 4, 8, 12 oder 16 Pixel als Basis für abgerundete Ecken.                                                                                                                                                                                        |
| **Schrift für Fließtext**     | Inter, Geist, DM Sans, Manrope oder die Systemschrift des Geräts.                                                                                                                                                                                 |
| **Schrift für Überschriften** | Wie Fließtext, Merriweather, Lora oder Playfair Display.                                                                                                                                                                                          |

Die Vorlagen **schorn.ai**, **Minimal**, **Modern**, **Elegant**, **Nature** und **Business** setzen jeweils alle fünf Werte. Du kannst sie danach einzeln anpassen. Die Web-App liefert die Schriften für lateinische und erweiterte lateinische Zeichen lokal aus. Für andere Zeichen nutzt der Browser verfügbare Ersatzschriften.

Prüfe die Lesbarkeit in beiden Vorschauen. Bei einer ungültigen Primärfarbe bleibt **Speichern** in allen Reitern gesperrt. Mit **Speichern** gilt das Design für die gesamte Web-App einschließlich Anmeldung. Lade bereits geöffnete Seiten neu. Der persönliche Hell- oder Dunkelmodus und die Farbpalette für einzelne Ressourcen bleiben erhalten.

Wähle **Standarddesign wiederherstellen** und anschließend **Speichern**, um zum Design von schorn.ai zurückzukehren. Logo, Texte und Farbvorlagen lassen sich unabhängig davon ändern.

## E-Mail-Vorlage für neue Zugänge

Unter **Text**, direkt nach dem Begrüßungstext, bearbeiten globale Administrator:innen die **E-Mail-Vorlage für neue Zugänge**. Klicke auf **Vorlage hinzufügen** und wähle die Sprache. Passe Betreff und Nachricht an und wähle **Speichern** in der Reiterleiste. Über **Sprachvariante hinzufügen** legst du weitere Sprachversionen der Vorlage an. Die Vorlage wird beim Erstellen einer Zugangsnachricht für ein neues Konto verwendet. Sie versendet keine E-Mail. Jede Sprachvariante erscheint wie der Begrüßungstext in einer Karte mit **Vorschau** und **Entfernen**. Die aufklappbare Vorschau ersetzt Platzhalter durch Beispieldaten.

Ohne eigene Vorlage wird ein deutscher oder englischer Standardtext verwendet. Fehlt eine Vorlage für die aktuelle Sprache, gilt die mit dem Stern markierte Vorlage. Entferne alle Varianten und speichere, um die Standardtexte wiederherzustellen.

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

- `platform_theme_get` liest Farben, Logos, Begrüßungstexte, E-Mail-Vorlagen, die gewählten Standardsprachen in `defaultLanguages`, das optionale `theme.design` und die sechs Vorlagen in `designPresets`. Erfordert die Stufe **Globale:r Administrator:in** und globale Administratorrechte.
- `platform_theme_update` ersetzt Theme, Begrüßung und Zugangsvorlagen zusammen. Erfordert die Stufe **Globale:r Administrator:in** und globale Administratorrechte. Lies vor Änderungen alle Werte mit `platform_theme_get`. Mit `defaultLanguages.logo`, `defaultLanguages.welcomeMessage` und `defaultLanguages.accessMessage` wählst du jeweils den Sprachcode einer mitgesendeten, ausgefüllten Variante. Ungültige Angaben verhindern das Speichern. Ohne Angabe gilt jeweils die erste übermittelte Variante. Übernimm für `theme.design` das Objekt `design` einer Vorlage oder passe dessen Felder `primary`, `base`, `radius`, `font` und `heading` an. Der Wert `body` für `heading` übernimmt die Schrift des Fließtexts. Ohne `theme.design` gilt wieder das Standarddesign. Die Vorschau ist nur im Web-Editor sichtbar.
- `platform_asset_upload`: Profilbild, Logo oder XRAG-Paket bis 10 MiB hochladen. Mindeststufe: **Benutzer:in**.
- `platform_asset_upload_url`: Uploadadresse für Profilbild, Logo oder XRAG-Paket erhalten. Mindeststufe: **Benutzer:in**.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../agent/edit/plattformzugriff.md).

`platform_user_access_message` erzeugt für globale Administrator:innen die konfigurierte Zugangsmail einschließlich Platzhaltern und Sprach-Fallback. Erforderlich sind Empfängerdaten, Reset-Key, Ablaufzeit und öffentliche Anwendungs-URL; Sprache und Zeitzone sind wählbar. Das Ergebnis ist ein vertraulicher Entwurf ohne Mailversand.
