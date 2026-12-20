---
title: "Datenbanken"
description: "Tabellen gemeinsam bearbeiten, Datensätze verknüpfen und einem Agenten Zugriff auf ausgewählte Tabellen geben."
lang: de
meta:
  app_urls:
    - "/app/databases"
    - "/app/databases/new"
    - "/app/databases/[databaseId]"
    - "/app/databases/[databaseId]/edit"
    - "/app/databases/[databaseId]/info"
  required_role: "Ab Benutzer:in lesen, ab Bearbeiter:in Zeilen ändern, ab Arbeitsplatzadministrator:in Datenbanken und Struktur verwalten."
  role_scope: "Arbeitsplatz der Datenbank"
  prerequisites: "Zugriff auf den Arbeitsplatz. Für Live-Änderungen muss der Realtime-Dienst erreichbar sein."
  status: "verfügbar"
  last_verified: "2026-12-20"
  source_files:
    - "apps/web/app/(main)/app/databases/page.tsx"
    - "apps/web/app/(main)/app/databases/_components/DatabaseList.tsx"
    - "apps/web/app/(main)/app/databases/_components/DatabaseInfo.tsx"
    - "apps/web/app/(main)/app/databases/_components/DatabaseEditor.tsx"
    - "apps/web/app/(main)/app/databases/_actions/saveDatabase.ts"
    - "apps/web/app/(main)/app/databases/_actions/deleteDatabase.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/page.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseView.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseGrid.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseColumnView.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseColumnEditor.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseCellEditor.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/tableDisplay.ts"
    - "apps/web/app/(main)/agent/_components/AgentEditorRoleDatabaseMounts.tsx"
    - "apps/web/app/_models/getDatabaseContext.ts"
    - "apps/web/lib/groupSortView/hook.ts"
    - "packages/database/src/config/viewPreferences.ts"
    - "packages/database/src/database/_schema.ts"
    - "packages/database/src/database/_validation.ts"
    - "packages/database/src/database/saveColumn.ts"
    - "packages/database/src/database/replaceDatabaseColumns.ts"
    - "packages/database/src/database/requireDatabaseAccess.ts"
    - "packages/database/src/database/uploadDatabaseAttachment.ts"
    - "packages/realtime/src/platform/databaseTools.ts"
    - "packages/realtime/src/platform/profileTools.ts"
    - "packages/realtime/src/platform/tools.ts"
    - "packages/realtime/src/platform/registry.ts"
    - "apps/realtime/src/chat/tools/database/tools.ts"
    - "supabase/migrations/20261218230333_workspace_databases.sql"
    - "supabase/migrations/20261218231159_database_attachment_lifecycle.sql"
---

# Datenbanken

Unter **Apps → Datenbanken** findest du die Tabellen deiner Arbeitsplätze. In einem Filmtagebuch kannst du etwa jeden Film einmal anlegen und mehrere Kritiken und Kinobesuche mit ihm verknüpfen.

Suche nach Name oder Beschreibung. Unter **Optionen** wechselst du zwischen **Karten** und **Tabelle**, sortierst nach Namen oder gruppierst nach Favoriten, Anfangsbuchstaben oder Arbeitsplatz. Das Sternsymbol nimmt eine Datenbank in deine [Favoriten](../me/index.md#favoriten-und-ansichten) auf. Über das Infosymbol siehst du den Arbeitsplatz und deine Rechte.

## Wer darf was?

| Rolle im Arbeitsplatz        | Rechte                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| Benutzer:in                  | Tabellen und gespeicherte Anhänge lesen, eigene Ansichten speichern.                            |
| Bearbeiter:in                | Zusätzlich Zeilen anlegen und löschen, Zellen bearbeiten und Dateien anhängen.                  |
| Arbeitsplatzadministrator:in | Zusätzlich Datenbanken anlegen, bearbeiten und löschen, Tabellen anlegen und Spalten verwalten. |
| Globale:r Administrator:in   | Dieselben Verwaltungsrechte in allen Arbeitsplätzen.                                            |

Alle Mitglieder des Arbeitsplatzes können die Inhalte lesen. Eine eingeschränkte Agentenverbindung betrifft nur die Werkzeuge dieser Agentenrolle.

## Datenbank einrichten

1. Wähle **Neue Datenbank** und öffne **Einstellungen**. Gib einen Namen ein und prüfe den Arbeitsplatz. **Nach dem Anlegen bleibt der Arbeitsplatz fest.**
2. Ergänze bei Bedarf Beschreibung, Farbe und Symbol. Über **Weitere Icons** findest du auch Symbole außerhalb der Vorauswahl. Prüfe unter **Übersicht** die Vorschau und wähle **Datenbank anlegen**.
3. Lege die erste Tabelle an. Über das **Plus neben den Tabellenreitern** erstellst du weitere Tabellen.
4. Über das **Plus rechts in der Kopfzeile** öffnest du **Neue Spalte**. Wähle einen eindeutigen Namen und einen Spaltentyp. Eine kurze Beschreibung hilft beim Ausfüllen.
5. Lege mit **Neue Zeile** unter der Tabelle einen Datensatz an. Klicke in eine Zelle, gib den Wert ein und wähle **Speichern**.

![Filmtagebuch mit Tabellenreitern, Filmtiteln, Genres und einer gesperrten Zeile](../assets/datenbank-tabelle.png)

Um die Einstellungen einer Spalte zu ändern, klicke auf die Spaltenüberschrift und wähle **Spalte bearbeiten** unter der Trennlinie. Diesen Eintrag siehst du nur mit Administrationsrechten. Vorhandene Werte müssen weiterhin zu den Regeln passen. Sind bereits Werte gespeichert, bleiben Spaltentyp, Zieltabelle und bei einer Auswahl der Wechsel zwischen Einzel- und Mehrfachauswahl gesperrt.

## Den passenden Spaltentyp wählen

| Spaltentyp                                     | Eingabe und Anzeige                                                                                                                                                                                               |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zahl, Währung, Prozent                         | Gib den vollständigen Wert ein. Für 25 % gibst du 25 ein. Bei Währung sind Euro und zwei feste Nachkommastellen voreingestellt.                                                                                   |
| Einzeiliger Text, mehrzeiliger Text (Markdown) | Verwende kurzen Text etwa für einen Filmtitel und Markdown für eine formatierte Kritik.                                                                                                                           |
| Telefonnummer, E-Mail-Adresse, Webadresse      | Gib die Nummer mit Vorwahl, eine E-Mail-Adresse oder eine vollständige HTTP- oder HTTPS-Adresse ein.                                                                                                              |
| Kontrollkästchen                               | Halte eine Ja/Nein-Entscheidung fest.                                                                                                                                                                             |
| Auswahl                                        | Schreibe jede Option in eine eigene Zeile. Aktiviere bei Bedarf **Mehrfachauswahl erlauben**.                                                                                                                     |
| Sternebewertung                                | Klicke auf einen der fünf Sterne. Mit **Halbe Sterne erlauben** wählst du links am vierten Stern 3,5 und rechts 4. Die Pfeiltasten ändern die Bewertung in denselben Schritten. **Zurücksetzen** setzt sie auf 0. |
| Anhang                                         | Eine Datei oder bei Mehrfachauswahl bis zu zehn Dateien mit jeweils höchstens 20 MiB. **Nur Bilder erlauben** beschränkt die Auswahl auf PNG, JPEG, GIF, WebP und AVIF.                                           |
| Datum, Uhrzeit, Dauer                          | Wähle Datum oder Uhrzeit. Gib eine Dauer in ganzen Sekunden ein. Die Vorschau zeigt Stunden, Minuten und Sekunden.                                                                                                |
| Verknüpfung zu einem Datensatz                 | Wähle eine Zieltabelle derselben Datenbank. In der Zelle wählst du dann eine Zeile dieser Tabelle, etwa den Film zur Kritik.                                                                                      |

Für Zahl, Währung und Prozent kannst du **Standardwert**, **Minimum** und **Maximum** unabhängig festlegen. Der Standardwert gilt für neue Zeilen. Eine geleerte Zelle bleibt leer. Die Vorschau verwendet die eingestellte Sprache. Mit einer festen Anzahl an Nachkommastellen rundet sie kaufmännisch. **Anzeigeeinheit** kürzt auf Tausend (k), Million (M) oder Milliarde (G). Bei zwei Nachkommastellen und Tausend erscheint 12 345 auf Deutsch als 12,35k. Der gespeicherte Wert bleibt vollständig erhalten.

Ein hochgeladener Anhang ist erst nach dem Speichern der Zelle für den Arbeitsplatz abrufbar. Ungespeicherte Uploads verfallen nach einer Stunde. Öffne gespeicherte Dateien über den Dateinamen.

## Datum und Uhrzeit gemeinsam bearbeiten

Für einen Kinobesuch weißt du vielleicht schon den Tag, aber noch keine Uhrzeit. Mit einer verknüpften Datumsspalte kannst du beides in derselben Zelle eintragen und die Uhrzeit später ergänzen.

1. Lege als Arbeitsplatzadministrator:in eine Spalte vom Typ **Datum** an oder öffne **Spalte bearbeiten** bei einer vorhandenen Datumsspalte.
2. Wähle unter **Uhrzeit verknüpfen** eine freie Uhrzeitspalte derselben Tabelle oder **Neue Uhrzeitspalte anlegen**. Den vorgeschlagenen Namen kannst du ändern. Wähle **Speichern**.
3. Öffne als Bearbeiter:in die gemeinsame Zelle. Wähle das Datum und bei Bedarf **Uhrzeit hinzufügen**. Mit **Speichern** übernimmst du beide Werte zusammen.

![Vorstellungen mit Beginn am selben Tag, einmal ohne Uhrzeit und einmal um 19:30 Uhr, sowie einer Vorstellung um Mitternacht](../assets/datenbank-beginn.png)

Ohne Uhrzeit gilt ein Datum als ganztägig. **00:00** bedeutet Mitternacht. Das Kreuz im Zeitfeld entfernt nur die Uhrzeit. Löschst du nur das Datum, bleibt die Uhrzeit erhalten. Die Sortierung der gemeinsamen Zelle berücksichtigt zuerst den Tag und dann die Uhrzeit. Beim Gruppieren bleiben alle Einträge eines Tages zusammen.

Die Verknüpfung gilt für die ganze Tabelle. Jede Uhrzeitspalte kann zu einer Datumsspalte gehören. Mit **Keine Uhrzeit** in den Einstellungen der Datumsspalte löst du die Verknüpfung und behältst beide Spalten mit ihren Werten. Löschst du eine der beiden Spalten, bleibt die andere samt ihren Werten erhalten.

## Tabellenansicht anpassen

Klicke auf eine **Spaltenüberschrift**. Wähle unter **Sortieren** die Richtung **Aufsteigend** oder **Absteigend**. Mit **Sortierung aufheben** stellst du die Reihenfolge der Erstellung wieder her.

Wähle **Gruppieren** etwa in der Spalte **Genre**. Ein Film mit zwei ausgewählten Genres erscheint in beiden Gruppen. Beide Einträge zeigen dieselbe Zeile. Über dieselbe Überschrift kannst du die **Gruppierung aufheben**. Für Zahlen, Währungen, Prozentwerte, Dauer, Uhrzeit, Markdown und Anhänge steht die Gruppierung nicht zur Verfügung.

Unter **Ansicht** über der Tabelle blendest du Spalten mit den Schaltern ein oder aus. Ziehe eine Spalte am Griff links an die gewünschte Stelle. Mit **Standard** zeigst du alle Spalten in ihrer ursprünglichen Reihenfolge an. Wähle **Übernehmen**, um die Tabelle mit dieser Auswahl anzusehen. Die Daten und Zugriffsrechte bleiben unverändert. Auch nach dem Ausblenden einer Spalte bleibt ihre Sortierung oder Gruppierung aktiv.

Um eine verknüpfte Uhrzeit nur in deiner Ansicht als eigene Spalte zu sehen, aktiviere unter **Ansicht** bei der Datumsspalte den Schalter **„Uhrzeit“ getrennt anzeigen**. Der Schalter zeigt den Namen der verknüpften Spalte. Wähle **Übernehmen**. Beide Spalten öffnen denselben Dialog. Ein Klick in die Uhrzeitspalte setzt den Fokus direkt ins Zeitfeld.

Mit **Ansicht speichern** speicherst du die Darstellung verknüpfter Spalten, Sichtbarkeit, Spaltenreihenfolge, Sortierung und Gruppierung für dein Konto und den aktuellen Tabellenreiter. **Zurücksetzen** verwirft ungespeicherte Änderungen an der Ansicht. Neue Spalten erscheinen in gespeicherten Ansichten rechts und sind zunächst sichtbar. Verknüpfte Uhrzeiten erscheinen standardmäßig beim Datum.

## Gemeinsam arbeiten

Änderungen erscheinen bei bestehender Live-Verbindung automatisch. Sobald du eine Zelle öffnest, sperrt die App die ganze Zeile. Schloss und Profilbild zeigen anderen, wer sie gerade bearbeitet. Andere Zeilen bleiben frei. **Speichern** oder **Abbrechen** gibt die Zeile wieder frei. Der Editor erneuert die Sperre alle 20 Sekunden. Nach einem Verbindungsabbruch läuft sie spätestens 60 Sekunden nach der letzten Erneuerung aus. Kopiere bei einer abgelaufenen Sperre deine Eingabe und öffne die Zelle erneut.

**Löschen ist endgültig.** Über das Kreuz am Zeilenende entfernst du den Datensatz. Löse zuerst Verknüpfungen, die aus anderen Zeilen auf ihn zeigen. **Spalte löschen** entfernt auch alle Werte dieser Spalte. Warte bei gesperrten Zeilen, bis die Bearbeitung beendet ist. Über **Datenbank bearbeiten → Datenbank löschen** entfernst du alle Tabellen und Datensätze. Verbundene Agenten verlieren den Zugriff.

## Einen Agenten verbinden

Wähle im [Rolleneditor](../agent/edit/rollen.md#datenbank-anbinden) **Werkzeuge → Datenbank anbinden**. Gib entweder **Alle aktuellen und künftigen Tabellen** oder einzelne Tabellen frei. Pro Tabelle ist nur eine Regel zulässig. Wähle **Nur lesen**, **Vor Änderungen nachfragen** oder **Lesen und schreiben**. Die letzte Einstellung erlaubt auch das Löschen von Zeilen ohne Rückfrage. Die Rechte der Person im Chat gelten bei jedem Aufruf.

![Agentenrolle mit Lesezugriff auf Filme und Rückfrage vor Änderungen an Kritiken](../assets/datenbank-agent.png)

Beschreibe im Prompt, wie der Agent bestehende Datensätze finden und verknüpfen soll. Für ein Filmtagebuch kann er zuerst nach Titel und Erscheinungsjahr suchen, einen fehlenden Film anlegen und dessen Zeilen-ID in Kritik und Check-in übernehmen. Bitte ihn, fehlende Angaben offen zu lassen.

Solange eine Verbindung besteht, ersetzt sie für diese Rolle die allgemeinen Datenbankwerkzeuge des Plattformzugriffs. Das Senden von Nachrichten und das Fortsetzen fehlgeschlagener Chats über den Plattformzugriff erfordern dann eine Bestätigung, weil der Zielagent andere Rechte haben kann. Nach Entfernen der letzten Verbindung kann wieder ein umfassenderer Plattformzugriff gelten. Beim [XRAG-Export](../settings/xrag.md) werden lokale Datenbankverbindungen ausgelassen. Prüfe nach einem Import die Verbindungen und den Plattformzugriff.

## Plattform-MCP und Agentenwerkzeuge

Der [Plattformzugriff](../agent/edit/plattformzugriff.md) über `/mcp` erfordert die angegebene Mindeststufe und die passende Rolle im betroffenen Arbeitsplatz. OAuth-Zustimmung oder Agentenkonfiguration können den Zugriff weiter einschränken.

| Werkzeug                                                                                                                   | Mindeststufe | Zweck und Grenzen                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform_databases_list`, `platform_database_read`                                                                        | `user`       | Zugängliche Datenbanken auflisten und Tabellen, Spalten und IDs einer Datenbank lesen.                                                                                             |
| `platform_database_rows`                                                                                                   | `user`       | Zeilen lesen, per ID auswählen oder nach Text suchen. Standardmäßig 25, höchstens 100 Zeilen pro Seite. Mit `nextOffset` fortsetzen.                                               |
| `platform_database_attachment_download`                                                                                    | `user`       | Gespeicherten Anhang aus der Tabelle über seinen Pfad in Base64-Blöcken herunterladen.                                                                                             |
| `platform_database_attachment_upload`                                                                                      | `editor`     | Bis 1 MiB pro Datei hochladen. Die zurückgegebenen Dateiangaben anschließend mit einem Zeilenwerkzeug speichern.                                                                   |
| `platform_database_row_add`, `platform_database_row_update`, `platform_database_row_delete`                                | `editor`     | Eine Zeile anlegen, angegebene Zellen ändern oder die Zeile löschen. Sperren und Verknüpfungen gelten auch hier.                                                                   |
| `platform_database_save`, `platform_database_delete`                                                                       | `workspace`  | Datenbank anlegen, Einstellungen ändern oder die Datenbank samt Inhalt löschen. Der Arbeitsplatz bleibt fest.                                                                      |
| `platform_database_table_add`                                                                                              | `workspace`  | Eine leere Tabelle hinzufügen.                                                                                                                                                     |
| `platform_database_column_save`, `platform_database_column_delete`                                                         | `workspace`  | Spalten anlegen, kompatible Änderungen speichern oder die Spalte samt Werten löschen.                                                                                              |
| `platform_chat_send`, `platform_chat_voice_send`, `platform_chat_retry`                                                    | `user`       | Text oder Sprache an einen zugänglichen Agenten senden oder einen fehlgeschlagenen eigenen Chat fortsetzen. Agentenrollen mit Datenbankverbindung brauchen dazu deine Bestätigung. |
| `platform_agent_get`                                                                                                       | `user`       | Konfiguration eines zugänglichen Agenten einsehen.                                                                                                                                 |
| `platform_agent_create`, `platform_agent_update`                                                                           | `workspace`  | Verbindungen unter `roles[].databaseMounts` konfigurieren. Erfordert Administrationsrechte im Agenten-Arbeitsplatz und Zugriff auf die ausgewählten Tabellen.                      |
| `platform_favorites_get`, `platform_favorites_update`, `platform_view_preferences_get`, `platform_view_preferences_update` | `user`       | Eigene Favoriten und Ansichten lesen oder speichern. Dadurch entstehen keine zusätzlichen Rechte.                                                                                  |

Für eine Datumsspalte verknüpft `platform_database_column_save` über `column.timeColumnId` eine freie Uhrzeitspalte derselben Tabelle. Alternativ legt `newTimeColumnName` auf der obersten Ebene die Uhrzeitspalte im selben Vorgang an. Lass beim Speichern der Datumsspalte beide Angaben weg, um die Verknüpfung zu lösen. Die Zeilenwerkzeuge lesen und schreiben weiterhin zwei Werte unter eigenen Spalten-IDs. Übergib Änderungen an beiden Werten in einem Aufruf, etwa `2027-01-15` für das Datum und `19:30` für die Uhrzeit. Mit `null` leerst du die jeweilige Zelle.

Für eine Datenbanktabelle verwenden die beiden Werkzeuge für Ansichten die ID `/app/databases/{databaseId}/{tableId}`. Das Feld `columns` enthält je Spalte `id` und `hidden` in der gewünschten Reihenfolge. Mit `separateTime: true` am Eintrag der Datumsspalte erscheint die verknüpfte Uhrzeit separat. Andernfalls gilt die Sichtbarkeit der Datumsspalte für beide Werte. Fehlende eigenständige Spalten erscheinen rechts und sichtbar. Mit `columns: []` stellst du die ursprüngliche Spaltenansicht wieder her.

In einer verbundenen Agentenrolle lesen `database-list` und `database-read` ab **Benutzer:in** die freigegebene Struktur und Zeilen. Ab **Bearbeiter:in** können `database-add-row`, `database-update-row` und `database-delete-row` je nach Regel Zeilen anlegen, ändern oder löschen. Bei **Vor Änderungen nachfragen** ist pro Schreibvorgang eine [Freigabe](../agent/chat/freigaben.md#datenbankzeilen) nötig. Diese Werkzeuge übertragen keine Dateien und ändern keine Tabellenstruktur.

Die Zeilensperre gehört zur Bearbeitungssitzung im Browser. Werkzeuge schreiben jeweils in einem Vorgang und können fremde Sperren weder übernehmen noch freigeben. Die Live-Verbindung aktualisiert die App. Externe MCP-Clients können Zeilen erneut abrufen, aber derzeit keine Änderungen abonnieren.
