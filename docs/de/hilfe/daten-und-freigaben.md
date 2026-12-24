---
title: "Daten, Speicherorte und Freigaben"
description: "Gemeinsame Ablagen, Gesprächsdateien, externe Zugriffe und Löschaktionen unterscheiden."
lang: de
meta:
  app_urls: []
  required_role: "Je nach Aktion; siehe Rollenangabe der jeweiligen Anleitung."
  role_scope: "Jeweiliger Speicherort und verwendeter Dienst"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-12-24"
  source_files:
    [
      "packages/realtime/src/platform/databaseTools.ts",
      "packages/database/src/database/setTableRowAccess.ts",
      "supabase/migrations/20261221172441_database_row_ownership.sql",
      "supabase/migrations/20261221175316_database_editor_write_protection.sql",
      "supabase/migrations/20261224181306_database_row_access_rules.sql",
      "supabase/migrations/20261224201708_database_private_reads.sql",
      "packages/database/src/database/rowAccess.ts",
      "packages/realtime/src/platform/storageTools.ts",
      "apps/web/app/_components/StorageHistoryDialog.tsx",
      "packages/database/src/storage/compareStorageVersions.ts",
      "apps/realtime/src/chat/tools/database/tools.ts",
      "apps/web/app/(main)/_actions/deleteActivity.ts",
      "apps/realtime/src/chat/tools/web/webFetch.ts",
      "apps/realtime/src/chat/tools/web/webSearch.ts",
      "apps/web/app/_components/transcription/StorageFilePreviewTranscription.tsx",
    ]
---

# Daten, Speicherorte und Freigaben

Bevor du Unterlagen hochlädst oder eine Werkzeugaktion bestätigst, prüfe den betroffenen Speicherort und die Aufgabe. Die Oberfläche verbindet mehrere Bereiche, die unterschiedliche Zugriffsrechte haben.

## Wo Inhalte verwendet werden

| Bereich                                   | Einordnung                                                                                                                         |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Dateien eines Chats**                   | Dem jeweiligen Gespräch zugeordnet; können als Nachrichtenanhang oder über Werkzeuge genutzt werden.                               |
| **Dateien einer Transkriptionsaktivität** | Medien und Ergebnisse des betreffenden Vorgangs.                                                                                   |
| **Dokumentenablage**                      | Gemeinsame Wissensquelle eines Arbeitsplatzes; Änderungen können andere Benutzer:innen und Agenten betreffen.                      |
| **[Datenbank](../app/databases.md)**      | Standardmäßig sehen alle Mitglieder die Zeilen und Anhänge. Die Administration kann den Zugriff je Tabelle und Rolle einschränken. |
| **Agentenkonfiguration**                  | Prompts, Modelle und Verbindungen; kann Zugangsdaten für externe Dienste enthalten.                                                |
| **Feedbacktext**                          | Die bewusst zusammengestellte Rückmeldung einschließlich ausgewählter Fehlermeldungen.                                             |

Eine Arbeitsplatzrolle gibt Zugriff auf die gemeinsamen Ressourcen des Arbeitsplatzes. Gespräche und Transkriptionsaktivitäten sind zusätzlich auf die jeweils berechtigten Personen beschränkt.

Die [Zugriffsregeln einer Tabelle](../app/databases.md#den-zeilenzugriff-festlegen) gelten auch für Agenten. Nur die Administration erhält die vollständigen Bedingungen und Vergleichswerte. Auch aus den sichtbaren Zeilen können sich Rückschlüsse auf eine Regel ergeben. Verwende dafür keine Geheimnisse. Ein angebundener Agent kann gelesene Werte an sein Modell übermitteln. Schränkst du den Zugriff später ein, bleiben bereits gelesene Daten in früheren Chats und Downloads erhalten.

Auch wenn du Text aus einer Ablagedatei entfernst, kann er noch in früheren Versionen stehen. Personen mit Schreibrechten für die Ablage können [gespeicherte Fassungen vergleichen](../app/documents/files.md#zwei-dateiversionen-vergleichen). Das gilt auch für frühere Transkripte mit manuellen Korrekturen.

## Externe Dienste

**Web Search** übermittelt Suchbegriffe an den gewählten Suchanbieter. **Web Fetch** ruft die angegebene Website auf. **MCP** übermittelt Werkzeugaufrufe an den angebundenen Dienst. Bei einem externen Sprachmodell werden Gesprächsinhalte und gegebenenfalls Anhänge an dessen Anbieter gesendet. Prüfe vor dem Hochladen vertraulicher Unterlagen unter **Agent → Info** das Modell und die angebundenen Werkzeuge; frage die Administration, ob diese Dienste für die Unterlagen freigegeben sind.

Eine Werkzeugfreigabe betrifft die angezeigte Aktion. Prüfe bei Schreibvorgängen Pfad und Inhalt, bei Webaktionen URL oder Suchanfrage. **Abbrechen** stoppt eine Generierung, macht bereits ausgeführte externe oder gespeicherte Aktionen jedoch nicht rückgängig.

## Löschen richtig einordnen

- **Favorit entfernen** und **Lösen** entfernen nur persönliche Markierungen.
- **Löschen im Verlauf** entfernt den Aktivitätseintrag. Gesprächs- und Dateidaten bleiben gespeichert; laufende Verarbeitung wird fortgesetzt.
- **Datenbank löschen** entfernt alle Tabellen, Zeilen und den Änderungsverlauf für den gesamten Arbeitsplatz. Änderungen in einer bestehenden Tabelle lassen sich [einzeln rückgängig machen](../app/databases.md#eine-änderung-rückgängig-machen). Das Entfernen einer Agentenverbindung lässt die Daten bestehen.
- **In den Papierkorb** entfernt Dateien aus der Dokumentenablage und ihren Suchergebnissen. Bearbeiter:innen können sie 30 Tage lang [wiederherstellen](../app/documents/files.md#dateien-aus-dem-papierkorb-zurückholen). Bei Ordnern lassen sich die enthaltenen Dateien einzeln zurückholen. Das Löschen der gesamten Ablage entfernt auch den Papierkorb.
- **Datei löschen** und **Ordner löschen** in Chat- und Transkriptionsaktivitäten entfernen die gewählten Inhalte ohne Papierkorb.
- Entferne vor dem Löschen einer Ablage oder eines Transkriptors deren Verbindungen aus Agenten und anderen Ablagen, die sie verwenden.

Für die Löschung gespeicherter Gesprächsdaten, verbliebener Storage-Objekte und Backups wende dich an die Betriebsadministration. Nenne die betroffene Aktivität oder Ablage und den gewünschten Umfang der Löschung. Eine automatische Löschfrist für Chats ist nicht einstellbar.

## Ergebnisse prüfen

Öffne bei einer KI-Antwort die genannten Quellen und vergleiche insbesondere Zahlen, Namen und Termine mit dem Original. Höre diese Stellen in einem Transkript nach, korrigiere den Abschnitt und wähle anschließend **Speichern & als geprüft markieren**.

Weiter: [Rollen](../me/permissions.md) · [Werkzeugfreigaben](../agent/chat/freigaben.md) · [Feedback prüfen](../feedback/index.md)

## Zugehörige MCP-Werkzeuge

`platform_databases_list` und `platform_database_read` zeigen ab Stufe **Benutzer:in** die zugänglichen Datenbanken und ihre Tabellenstruktur. Ab **Bearbeiter:in** liest `platform_database_changes` den zugänglichen Verlauf und `platform_database_row_undo` nimmt einen erlaubten Zeilenvorgang zurück. Bei gefiltertem oder gesperrtem Lesezugriff für Bearbeiter:innen bleibt der Zeilenverlauf der Administration vorbehalten. Für `platform_database_column_undo` und `platform_database_table_row_access` brauchst du mindestens die Stufe **Arbeitsplatzadministrator:in** und Administrationsrechte im betroffenen Arbeitsplatz. Damit kannst du eine Spaltenänderung zurücknehmen bzw. die [Lese- und Schreibregeln der Tabelle](../app/databases.md#plattform-mcp-und-agentenwerkzeuge) ersetzen. Prüfe dabei, ob bisher private Zeilen sichtbar werden.

Für die folgenden Werkzeuge brauchst du mindestens die Stufe **Bearbeiter:in** und Schreibrechte an der Ablage. `platform_file_delete` verschiebt Dateien in den Papierkorb. `platform_file_history` listet bis zu 20 frühere Versionen oder den Papierkorb auf. `platform_file_compare` liefert die Texte zweier gespeicherter Versionen derselben Datei bis 1 MiB je Stand. Einträge aus dem Papierkorb sind vom Vergleich ausgeschlossen. `platform_file_restore` stellt eine Version oder eine gelöschte Datei wieder her. Für gelöschte Dateien gelten die [30-Tage-Frist und ein freier Zielpfad](../app/documents/files.md#zugehörige-mcp-werkzeuge).
