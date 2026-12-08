---
title: "Darstellung und Farbvorlagen"
description: "Basis-Theme, Schriften, Logo, Begrüßungstext und Farbvorlagen der Instanz verwalten."
lang: de
meta:
  app_urls: ["/settings/theme", "/settings/theme?view=base"]
  required_role: "Administrator:in (admin) für den vorgesehenen Verwaltungszugang."
  role_scope: "Instanzweite Darstellung; persönliche Anzeige separat"
  prerequisites: "Keine."
  status: "verifiziert"
  last_verified: "2026-12-08"
  source_files:
    [
      "apps/web/app/(settings)/settings/theme/page.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeEditor.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeBaseTab.tsx",
      "apps/web/app/layout.tsx",
      "apps/web/app/signin/_components/SignInWelcome.tsx",
      "packages/database/src/config/baseThemeCss.ts",
      "packages/ui/src/styles/fonts.css",
      "apps/web/app/(settings)/settings/theme/_components/ThemeLogoEditor.tsx",
      "apps/web/app/(settings)/settings/theme/_components/ThemeWelcomeEditor.tsx",
      "apps/web/app/(settings)/settings/theme/_actions/updateThemeSettings.ts",
      "apps/web/lib/themeEditorSettings.ts",
      "packages/database/src/config/setSystemConfigs.ts",
      "apps/web/app/(settings)/settings/theme/_components/ThemeAccessMessageEditor.tsx",
      "apps/web/lib/accessMessage.ts",
      "apps/web/app/_components/Logo.tsx",
      "supabase/migrations/20261020084830_public_theme_settings.sql",
      "packages/database/src/config/saveThemeSettings.ts",
      "packages/database/src/config/themeSettings.ts",
      "packages/realtime/src/platform/settingsTools.ts",
    ]
---

# Darstellung und Farbvorlagen

Unter **Einstellungen → Darstellung** verwalten globale Administrator:innen das Basis-Theme, das Logo, den Begrüßungstext und die Farbvorlagen der Instanz. Die Übersicht zeigt die aktuelle Vorschau. Der letzte Reiter **Basis** ist unter `/settings/theme?view=base` erreichbar. Auch die übrigen Reiter sind direkt verlinkbar: `?view=logos` öffnet **Logo**, `?view=texts` **Text** und `?view=colors` den Farbbereich. Ohne `view` erscheint die Übersicht. Die Browsernavigation **Zurück/Vorwärts** stellt den zuvor gewählten Reiter wieder her. Bei ungespeicherten Änderungen an Basis-Theme, Logo, Farben oder Texten erscheint neben dem Seitentitel ein Stiftsymbol. Darüber kannst du diese Änderungen nach Bestätigung verwerfen. Während eines Uploads oder Speichervorgangs ist das Verwerfen gesperrt.

## Basis-Theme und Schriften

Kopiere das CSS aus [shadcn/create](https://ui.shadcn.com/create) und füge es unter **Basis** in das Feld **Basis-CSS** ein. Mit **Speichern** gelten die eingetragenen Werte für die gesamte Web-Instanz, einschließlich der Anmeldung. Der `:root`-Block legt die gemeinsamen Werte fest. Ein zusätzlicher `.dark`-Block kann sie im Dunkelmodus überschreiben. Fehlende Angaben verwenden die vorhandenen Theme-Werte. Auf der Anmeldeseite bestimmt `--primary` den Hintergrund des Begrüßungstextes und `--primary-foreground` die Schriftfarbe.

```css
:root {
  --primary: oklch(0.45 0.17 280);
  --primary-foreground: oklch(0.985 0 0);
  --font-sans: "Public Sans", sans-serif;
  --font-heading: "Merriweather", serif;
  --radius: 0.75rem;
}

.dark {
  --primary: oklch(0.78 0.12 280);
  --primary-foreground: oklch(0 0 0);
}
```

Inter ist die Standardschrift. Inter, Montserrat, Noto Sans, Noto Serif, Roboto, Public Sans, Space Grotesk und Merriweather werden mit der Anwendung ausgeliefert. Bei einer Liste wählt die App die erste unterstützte Schrift. Findet sie keine, gilt die bisherige Schrift des jeweiligen Theme-Werts. Externe Schriftimporte und fremde CSS-Regeln werden ignoriert. Leere das Feld und wähle **Speichern**, um zur Standarddarstellung zurückzukehren.

## Logo ändern

Wähle im Reiter **Logo** eine Sprache über **Sprache hinzufügen**. Lade mit **Logo hochladen** eine PNG-, JPEG-, WebP-, GIF- oder SVG-Datei mit maximal 5 MB hoch oder ziehe die Datei auf die Karte der gewünschten Sprache. Ergänze bei Bedarf einen Alternativtext. Klicke anschließend auf **Speichern** in der oben haftenden Reiterleiste. Der Upload allein übernimmt das Logo noch nicht dauerhaft.

Das gespeicherte Logo erscheint oben in der Sidebar. Die erste gespeicherte Variante gilt für alle Sprachen; weitere Sprachvarianten ersetzen sie nur in der jeweiligen Sprache. Ohne eigenes Logo erscheint das Systemlogo. Entferne zum Zurücksetzen die Varianten und speichere erneut.

Logo-Dateien und die Darstellungskonfiguration sind ohne Anmeldung lesbar. Verwende dafür keine vertraulichen Inhalte. Änderungen bleiben globalen Administrator:innen vorbehalten.

## Begrüßungstext und Farbvorlagen

Im Reiter **Text** kannst du den Begrüßungstext mit Vorschau und Sprachvarianten bearbeiten. Im Fußbereich jeder Sprachkarte findest du **Vorschau** zum Ein- und Ausklappen der formatierten Ansicht und **Entfernen** zum Entfernen der Variante. Alle Bereiche verwenden gemeinsam **Speichern** in der Reiterleiste und das Stiftsymbol zum Verwerfen neben dem Seitentitel. Ein Speichervorgang übernimmt Basis-Theme, Logo, Farben, Begrüßungstext und E-Mail-Vorlagen zusammen.

Im Farbbereich kannst du Vorlagen bearbeiten, hinzufügen, entfernen und umsortieren. Über **Speichern** in der Reiterleiste werden die Änderungen dauerhaft übernommen; du kannst auch die Standardvorlagen wiederherstellen.

![Farbvorlage mit Vorschau und Regler](../assets/farbvorschau.png)

Die konkrete Farbe eines Agenten, einer Dokumentenablage oder eines Transkriptors wählst du weiterhin in den Aussehenseinstellungen des jeweiligen Editors und speicherst die Ressource dort.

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

- `platform_theme_get`: Gespeichertes Basis-CSS, Farben, Logos und Nachrichtenvorlagen lesen. Mindeststufe: **Globale:r Administrator:in**.
- `platform_theme_update`: Theme, Begrüßung und Zugangsvorlagen gemeinsam speichern. Mindeststufe: **Globale:r Administrator:in**.
- `platform_asset_upload`: Profilbild, Logo oder XRAG-Paket bis 10 MiB hochladen. Mindeststufe: **Benutzer:in**.
- `platform_asset_upload_url`: Uploadadresse für Profilbild, Logo oder XRAG-Paket erhalten. Mindeststufe: **Benutzer:in**.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../agent/edit/plattformzugriff.md).

`platform_user_access_message` erzeugt für globale Administrator:innen die konfigurierte Zugangsmail einschließlich Platzhaltern und Sprach-Fallback. Erforderlich sind Empfängerdaten, Reset-Key, Ablaufzeit und öffentliche Anwendungs-URL; Sprache und Zeitzone sind wählbar. Das Ergebnis ist ein vertraulicher Entwurf ohne Mailversand.
