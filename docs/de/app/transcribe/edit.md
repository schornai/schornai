---
title: "Transkriptoren bearbeiten, kopieren und löschen"
description: "Transkriptionsmodell, Prompt und allgemeine Einstellungen verwalten."
lang: de
meta:
  app_urls: ["/app/transcribe/[transcriberId]/edit"]
  required_role: "Arbeitsplatzadministrator:in (workspace-admin) oder Administrator:in (admin)."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Ein verfügbares Transkriptionsmodell; optional Namen und Fachbegriffe für den Prompt."
  status: "verfügbar"
  last_verified: "2026-12-03"
  source_files:
    [
      "apps/web/app/(main)/app/transcribe/[transcriberId]/_components/TranscriberEditorSettingsAppearance.tsx",
      "apps/web/app/(main)/app/transcribe/[transcriberId]/_components/TranscriberEditorOverview.tsx",
      "apps/web/app/_actions/storageQueueProcessFiles.ts",
      "apps/web/app/(main)/app/transcribe/[transcriberId]/_components/TranscriberEditor.tsx",
      "apps/web/app/(main)/app/transcribe/[transcriberId]/_components/TranscriberEditorSettingsRetries.tsx",
      "apps/transcriber-mac/src/core/transcribe.py",
      "apps/web/app/(main)/app/transcribe/_components/TranscriberIconGroupActions.tsx",
      "supabase/migrations/20260204124237_transcription.sql",
    ]
---

# Transkriptoren bearbeiten, kopieren und löschen

Wähle **Bearbeiten** am Transkriptor. Im Editor findest du **Übersicht**, **Prompt** und **Einstellungen**.

Die **Übersicht** zeigt den Prompt und die Einstellungen in eigenen Abschnitten. Über den jeweiligen Titel oder Hilfetext öffnest du den Reiter. Am Ende der Übersicht kannst du den Transkriptor speichern, als neuen Transkriptor speichern oder löschen. Beim Anlegen steht dort **Transkriptor erstellen**.

![Prompt-Feld mit Fachbegriffen und dem Projektnamen „Nordstern“](../../assets/transkriptor-prompt.png)

## Konfiguration anpassen

Unter **Prompt** hinterlegst du Hinweise für die Spracherkennung, besonders Namen und Fachwörter. Unter **Einstellungen** wählst du Modell, Arbeitsplatz, Name, Beschreibung, Farbe und Icon. In der [Standardpalette](../../settings/theme.md#farbauswahl) findest du frühere Farbtöne unter **Weitere Farben**.

Wähle anschließend **Speichern** beziehungsweise **Transkriptor speichern**. Rücksetzsymbole verwerfen einzelne Änderungen. Über **Änderungen verwerfen** kannst du nach Bestätigung alle noch nicht gespeicherten Änderungen zurücksetzen.

Bei einem externen Modell sendet der Realtime-Server die Tonspur und den Prompt an den konfigurierten Anbieter. Liefert er ausschließlich Text, erscheint das Ergebnis als ein bearbeitbarer Abschnitt über die gesamte Aufnahme.

Für lokale Whisper-Modelle stehen unter **Einstellungen → Automatische Wiederholungsversuche** drei Stufen zur Auswahl.

- **Schnell:** ein Versuch pro Audioabschnitt, ohne automatische Wiederholung.
- **Ausgewogen:** bis zu drei Versuche pro Audioabschnitt.
- **Gründlich:** bis zu sechs Versuche pro Audioabschnitt; entspricht dem bisherigen Standard.

Wiederholungen erfolgen nur bei unsicheren oder stark wiederholten Erkennungsergebnissen. Mehr Versuche können die Erkennung verbessern, benötigen aber zusätzliche Zeit. Ein problemloser Abschnitt wird auch bei **Gründlich** nur einmal erkannt. Bestehende Transkriptoren ohne gespeicherte Stufe verwenden weiterhin **Gründlich**.

Prüfe neue Einstellungen mit einer kurzen Aufnahme. Für bestehende Transkripte kannst du einzelne Fehler in der [Abschnittsbearbeitung](transkription.md) korrigieren oder über **Erneut verarbeiten** die gesamte Datei mit der aktuellen Konfiguration neu transkribieren. Sichere zuvor manuelle Korrekturen; sie werden dabei ersetzt.

## Kopie erstellen

**Als neuen Transkriptor speichern** erzeugt eine eigenständige Konfiguration. Gib ihr einen passenden Namen, beispielsweise für einen anderen Fachbereich. Bestehende Aufnahmen und Transkriptionsaktivitäten werden dadurch nicht dupliziert.

## Transkriptor löschen

Wähle **Transkriptor löschen** und bestätige den Dialog. Die Aktion ist in der Oberfläche nicht rückgängig zu machen. Prüfe vorher, ob Agenten oder Dokumentenablagen diesen Transkriptor noch für automatische Medienverarbeitung verwenden, und passe deren Zuordnungen an.

Für die Konfiguration brauchst du Arbeitsplatzadministratorrechte oder globale Administratorrechte. Bei einem Arbeitsplatzwechsel benötigst du diese Rechte sowohl im bisherigen als auch im neuen Arbeitsplatz.

## Zugehörige MCP-Werkzeuge

**Mindeststufe:** Arbeitsplatzadministrator:in. `platform_transcribers_list` liest zugängliche Konfigurationen ab Benutzerstufe. `platform_transcriber_create`, `platform_transcriber_update` und `platform_transcriber_delete` verwalten Transkriptoren im berechtigten Arbeitsplatz. Beim Anlegen und Bearbeiten kann `modelIdentifier` die Kennung eines registrierten externen Transkriptionsmodells enthalten.

Verbindung und gemeinsame Berechtigungsregeln: [Plattformzugriff](../../agent/edit/plattformzugriff.md).
