---
title: "Datenbanken"
description: "Tabellen als Kalender, Kanban-Board, Zeitleiste oder Gantt-Diagramm nutzen, Zeilen bearbeiten und filtern, Zugriffsregeln festlegen und Agenten anbinden."
lang: de
meta:
  app_urls:
    - "/app/databases"
    - "/app/databases/new"
    - "/app/databases/[databaseId]"
    - "/app/databases/[databaseId]/edit"
    - "/app/databases/[databaseId]/info"
  required_role: "Ab Benutzer:in lesen, ab Bearbeiter:in freigegebene Zeilen ändern, ab Arbeitsplatzadministrator:in Datenbanken, gemeinsame Ansichten, Zugriffsregeln und Struktur verwalten."
  role_scope: "Arbeitsplatz der Datenbank"
  prerequisites: "Zugriff auf den Arbeitsplatz und eine Verbindung zum Webserver und zum Realtime-Dienst."
  status: "verfügbar"
  last_verified: "2026-12-28"
  source_files:
    - "apps/web/app/(main)/app/databases/page.tsx"
    - "apps/web/app/(main)/app/databases/_components/DatabaseList.tsx"
    - "apps/web/app/(main)/app/databases/_components/DatabaseInfo.tsx"
    - "apps/web/app/(main)/app/databases/_components/DatabaseIconGroupActions.tsx"
    - "apps/web/app/_components/xrag/XRAGObjectActions.tsx"
    - "apps/web/app/_components/xrag/XRAGIdentitySettings.tsx"
    - "apps/web/app/(main)/app/xrag/_components/XRAGTransfer.tsx"
    - "packages/database/src/xrag/getDatabaseExport.ts"
    - "packages/database/src/xrag/_databaseSnapshot.ts"
    - "packages/database/src/xrag/stageDatabaseImport.ts"
    - "packages/database/src/xrag/resolveDatabaseReferences.ts"
    - "packages/realtime/src/platform/xragTools.ts"
    - "packages/realtime/src/platform/automationTools.ts"
    - "apps/web/lib/htmlSdk/tables.ts"
    - "apps/web/lib/htmlSdk/dispatch.ts"
    - "apps/web/lib/htmlSdk/Subscriptions.tsx"
    - "apps/web/app/_components/StorageHtmlSdkLog.tsx"
    - "apps/web/app/_components/StorageHtmlSdkRow.tsx"
    - "supabase/migrations/20261220150000_automation_database_events.sql"
    - "supabase/migrations/20261220151000_xrag_databases.sql"
    - "apps/web/app/(main)/app/databases/_components/DatabaseEditor.tsx"
    - "apps/web/app/(main)/app/databases/_actions/saveDatabase.ts"
    - "apps/web/app/(main)/app/databases/_actions/deleteDatabase.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/page.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseView.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseViewEditor.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseViewContent.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseRowDetails.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseDeleteDialog.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/useDragClickGuard.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseCalendar.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/calendarDates.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseKanban.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/kanbanOrder.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseSchedule.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/useGanttDrag.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/ganttDependencies.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/scheduleRows.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/saveDatabaseView.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/deleteDatabaseView.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/moveDatabaseRow.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/setDatabaseKanbanColumns.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseLoadState.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseHistory.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/getDatabaseChanges.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/undoDatabaseChange.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseGrid.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseFilters.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseRowAccess.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseTableAccessFields.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/setTableRowAccess.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseColumnView.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseColumnEditor.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseCellEditor.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseCellPreview.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/useRowLease.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/lockRow.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/releaseRow.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/updateRow.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_actions/deleteRow.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/tableDisplay.ts"
    - "apps/web/app/(main)/agent/_components/AgentEditorRoleDatabaseMounts.tsx"
    - "apps/web/app/_models/getDatabaseContext.ts"
    - "apps/web/lib/groupSortView/hook.ts"
    - "packages/database/src/config/viewPreferences.ts"
    - "packages/database/src/database/_schema.ts"
    - "packages/database/src/database/_validation.ts"
    - "packages/database/src/database/getDatabase.ts"
    - "packages/database/src/database/getDatabaseKanbanOrder.ts"
    - "packages/database/src/database/getDatabaseKanbanColumns.ts"
    - "packages/database/src/database/setDatabaseKanbanColumns.ts"
    - "packages/database/src/database/views.ts"
    - "packages/database/src/database/getDatabaseViewDefinition.ts"
    - "packages/database/src/database/changeDatabaseView.ts"
    - "packages/database/src/database/saveDatabaseView.ts"
    - "packages/database/src/database/deleteDatabaseView.ts"
    - "packages/database/src/database/moveDatabaseRow.ts"
    - "packages/database/src/database/gantt.ts"
    - "packages/database/src/database/linkLabelColumn.ts"
    - "packages/database/src/database/addTable.ts"
    - "packages/database/src/database/setTableRowAccess.ts"
    - "packages/database/src/database/getDatabaseRowPage.ts"
    - "packages/database/src/database/rowFilters.ts"
    - "packages/database/src/database/_history.ts"
    - "packages/database/src/database/changeDatabaseRow.ts"
    - "packages/database/src/database/deleteRow.ts"
    - "packages/database/src/database/downloadDatabaseAttachmentChunk.ts"
    - "packages/database/src/database/saveColumn.ts"
    - "packages/database/src/database/replaceDatabaseColumns.ts"
    - "packages/database/src/database/requireDatabaseAccess.ts"
    - "packages/database/src/database/getDatabaseChanges.ts"
    - "packages/database/src/database/undoDatabaseChange.ts"
    - "packages/database/src/database/uploadDatabaseAttachment.ts"
    - "packages/realtime/src/platform/databaseTools.ts"
    - "packages/realtime/src/tools/readDatabaseRows.ts"
    - "packages/utils/src/appPaths.ts"
    - "packages/realtime/src/platform/profileTools.ts"
    - "packages/realtime/src/platform/tools.ts"
    - "packages/realtime/src/platform/registry.ts"
    - "apps/realtime/src/chat/tools/database/tools.ts"
    - "supabase/migrations/20261218230333_workspace_databases.sql"
    - "supabase/migrations/20261218231159_database_attachment_lifecycle.sql"
    - "supabase/migrations/20261220134141_database_change_history.sql"
    - "supabase/migrations/20261221055804_database_lock_renewals.sql"
    - "supabase/migrations/20261221100000_xrag_database_limits_and_drafts.sql"
    - "supabase/migrations/20261221172441_database_row_ownership.sql"
    - "supabase/migrations/20261221175316_database_editor_write_protection.sql"
    - "supabase/migrations/20261224181306_database_row_access_rules.sql"
    - "apps/web/lib/DatabaseRevisionRoom.tsx"
    - "packages/database/src/database/_realtime.ts"
    - "packages/database/src/database/getDatabaseNotificationVersion.ts"
    - "packages/realtime/src/documents/database/notifyDatabaseChange.ts"
    - "packages/realtime/src/documents/database/accessChanges.ts"
    - "packages/realtime/src/server/createRealtimeAuthentication.ts"
    - "supabase/migrations/20261225000000_database_hocuspocus.sql"
    - "supabase/migrations/20261226092002_database_views.sql"
    - "supabase/migrations/20261226101433_database_kanban_order.sql"
    - "supabase/migrations/20261226105319_database_kanban_links.sql"
    - "supabase/migrations/20261226120526_database_kanban_columns.sql"
    - "packages/database/src/database/getDatabaseSessionDeadline.ts"
    - "packages/database/src/realtime/getRealtimeDocumentPermission.ts"
    - "packages/realtime/src/server/createDatabaseExtension.ts"
    - "supabase/migrations/20261224204611_database_notifications.sql"
    - "packages/database/src/database/getDatabaseVisibleRevision.ts"
    - "supabase/migrations/20261224201708_database_private_reads.sql"
    - "supabase/migrations/20261224201715_xrag_authorization_and_access_links.sql"
    - "packages/database/src/database/rowAccess.ts"
    - "supabase/migrations/20261221172442_database_admin_access.sql"
---

# Datenbanken

Unter **Apps → Datenbanken** findest du die Datenbanken deiner Arbeitsplätze. In einer Tabelle entspricht jede Zeile einem Datensatz. Du kannst Datensätze innerhalb derselben Datenbank über mehrere Tabellen hinweg verknüpfen.

Suche nach Name oder Beschreibung. Unter **Optionen** wechselst du zwischen **Karten** und **Tabelle**, sortierst nach Namen oder gruppierst nach Favoriten, Anfangsbuchstaben oder Arbeitsplatz. Das Sternsymbol nimmt eine Datenbank in deine [Favoriten](../me/index.md#favoriten-und-ansichten) auf. Über das Infosymbol siehst du den Arbeitsplatz und deine Rechte.

## Wer darf was?

| Rolle im Arbeitsplatz        | Rechte                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Benutzer:in                  | Freigegebene Zeilen und Anhänge lesen, Zeilen filtern, persönliche Tabelleneinstellungen speichern.              |
| Bearbeiter:in                | Je nach Tabellenregeln Zeilen lesen, anlegen, ändern und löschen sowie Dateien anhängen.                         |
| Arbeitsplatzadministrator:in | Datenbanken, Tabellen, Spalten und gemeinsame Ansichten verwalten, Zugriff festlegen und alle Zeilen bearbeiten. |
| Globale:r Administrator:in   | Dieselben Verwaltungsrechte in allen Arbeitsplätzen.                                                             |

## Datenbank einrichten

1. Wähle **Neue Datenbank** und öffne **Einstellungen**. Gib einen Namen ein und prüfe den Arbeitsplatz. **Nach dem Anlegen bleibt der Arbeitsplatz fest.**
2. Ergänze bei Bedarf Beschreibung, Farbe und Symbol. Über **Weitere Icons** findest du auch Symbole außerhalb der Vorauswahl. Prüfe unter **Übersicht** die Vorschau und wähle **Datenbank anlegen**.
3. Lege die erste Tabelle an und prüfe den [Zeilenzugriff](#den-zeilenzugriff-festlegen). Über das **Plus neben den Tabellenreitern** wählst du anschließend **Neue Tabelle** oder [**Neue Ansicht**](#gemeinsame-ansichten-anlegen).
4. Über das **Plus rechts in der Kopfzeile** öffnest du **Neue Spalte**. Wähle einen eindeutigen Namen und den [Spaltentyp](#den-passenden-spaltentyp-wählen). Eine kurze Beschreibung hilft beim Ausfüllen.
5. Wähle **Neue Zeile** unter der Tabelle. Fülle im Dialog mindestens ein Feld aus oder übernimm einen Standardwert. Mit **Erstellen** speicherst du alle Angaben zusammen. **Abbrechen** verwirft den Entwurf und löst keine Automation aus.
6. Klicke zum nachträglichen Bearbeiten in eine Zelle, ändere den Wert und wähle **Speichern**.

Wird eine Spalte in einem Zugriffsfilter verwendet, passe die Regel an, bevor du diese Spalte löschst oder eine dort verwendete Auswahloption entfernst. Ungültige Zugriffsregeln verhindern das Speichern.

Um die Einstellungen einer Spalte zu ändern, klicke auf die Spaltenüberschrift und wähle **Spalte bearbeiten** unter der Trennlinie. Diesen Eintrag siehst du nur mit Administrationsrechten. Vorhandene Werte müssen weiterhin zu den Regeln passen. Sind bereits Werte gespeichert, bleiben Spaltentyp, Zieltabelle und bei einer Auswahl der Wechsel zwischen Einzel- und Mehrfachauswahl gesperrt.

Hat jemand die Spalte inzwischen geändert, bricht die App das Speichern oder Löschen ab. Öffne die Spalte erneut und prüfe die aktuellen Einstellungen.

## Gemeinsame Ansichten anlegen

Eine gemeinsame Ansicht zeigt die Zeilen einer Tabelle in einem eigenen Reiter. Du kannst zum Beispiel dieselben Aufgaben nach Fälligkeit im Kalender und nach Status auf einem Kanban-Board sehen. Für alle Reiter gelten die [Zugriffsregeln der Quelltabelle](#den-zeilenzugriff-festlegen). Deine [persönlichen Filter und Spalteneinstellungen](#tabellenansicht-anpassen) gelten nur im Tabellenreiter.

1. Klicke als Arbeitsplatzadministrator:in auf das **Plus neben den Tabellenreitern** und wähle **Neue Ansicht**.
2. Wähle die **Quelltabelle** und gib der Ansicht einen Namen, der für diese Tabelle noch frei ist. Wähle den **Ansichtstyp** und die passenden Spalten. Fehlt eine benötigte Spalte, [lege sie zuerst in der Tabelle an](#datenbank-einrichten).
3. Unter **Titel der Einträge** kannst du eine Spalte für die Beschriftung auswählen. **Automatisch** bevorzugt die erste einzeilige Textspalte. Ist der Titel leer, erscheint die Zeilennummer.
4. Wähle **Erstellen**. Alle mit Zugriff auf die Datenbank können die Ansicht öffnen. Über den Tabellennamen in der Ansicht gelangst du zur Quelltabelle.

| Ansichtstyp        | Benötigte Spalten                                                                                                         | Anzeige                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Kalender**       | Ein **Datum**, bei Bedarf mit [verknüpfter Uhrzeit](#datum-und-uhrzeit-gemeinsam-bearbeiten)                              | Wechsle zwischen **Tag**, **Woche**, **Monat** und **Jahr**. Unter **Ohne Datum** findest du noch nicht terminierte Einträge. |
| **Kanban-Board**   | Eine **Auswahl** ohne Mehrfachauswahl oder eine **Verknüpfung zu einem Datensatz**                                        | Jede Option oder jede für dich sichtbare Zeile der Zieltabelle wird zu einer Spalte.                                          |
| **Zeitleiste**     | Ein Startdatum und ein zweites **Datum** oder eine **Dauer**                                                              | Die Einträge sind zeitlich sortiert und nach Starttag gruppiert.                                                              |
| **Gantt-Diagramm** | Wie bei der Zeitleiste. Optional wählst du eine Prozentspalte für **Fortschritt** und eine Verknüpfung für **Vorgänger**. | Balken zeigen Zeiträume. Eine Raute markiert einen Meilenstein mit der Dauer 0. Mit den Lupen veränderst du die Zeitskala.    |

Die **Zeitleiste** und das **Gantt-Diagramm** berücksichtigen verknüpfte Uhrzeiten. Fehlt die Startzeit, beginnt der Zeitraum um Mitternacht. Ein Enddatum ohne Uhrzeit schließt den gesamten letzten Tag ein. Eine **Dauer** zählt ab dem Start in Sekunden. Fehlt ein Wert oder liegt das Ende vor dem Start, findest du die Zeile unter **Nicht eingeplant**.

Über **Ansicht bearbeiten** kannst du Name, Typ und Spalten ändern. Die Quelltabelle bleibt fest. Wurde eine ausgewählte Spalte gelöscht oder ihr Typ geändert, wähle hier eine passende Spalte aus.

Mit **Ansicht löschen** entfernst du die gemeinsame Ansicht. Die Quelltabelle und ihre Daten bleiben erhalten. Änderungen an der Ansicht selbst kannst du über den Tabellenverlauf nicht zurücknehmen.

### Einträge öffnen und bearbeiten

Klicke auf einen Termin im **Kalender**, eine Karte auf dem **Kanban-Board** oder einen Eintrag in der **Zeitleiste**. Im **Gantt-Diagramm** kannst du auf den Aufgabennamen, die Balkenmitte oder die Raute klicken. Mit der Tastatur erreichst du den Eintrag über **Tab** und öffnest ihn mit **Enter** oder der **Leertaste**. Das geht auch unter **Ohne Datum** und **Nicht eingeplant**.

Die Detailkarte zeigt zu jedem Wert den Spaltennamen. Du siehst alle Spalten der Quelltabelle, auch die im Tabellenreiter ausgeblendeten. Anhänge kannst du über den Dateinamen herunterladen. Zum Öffnen genügen Leserechte. Beim Lesen sperrst du die Zeile nicht.

1. Wähle **Bearbeiten**. Dafür brauchst du mindestens die Rolle **Bearbeiter:in** und Schreibrechte für die Zeile. Bearbeitet gerade jemand anderes den Eintrag, warte, bis die [Zeilensperre](#gemeinsam-arbeiten) aufgehoben ist.
2. Ändere ein oder mehrere Felder, zum Beispiel Datum, Uhrzeit und Ort eines Termins. Datum und Uhrzeit haben in der Detailkarte auch dann eigene Felder, wenn sie im Tabellenreiter zusammenstehen.
3. Mit **Speichern** übernimmst du alle geänderten Felder gemeinsam in die Quelltabelle. Die Änderungen gelten für alle Ansichten dieser Tabelle. Mit **Abbrechen** verwirfst du deinen Entwurf.

### Einen Eintrag löschen

Wähle in der [Detailkarte](#einträge-öffnen-und-bearbeiten) **Zeile löschen** oder klicke in der Tabelle auf das Kreuz am Zeilenende. In beiden Fällen öffnet sich derselbe Dialog. Mit **Löschen** entfernst du den Datensatz aus der Quelltabelle und allen ihren Ansichten.

Dafür brauchst du mindestens die Rolle **Bearbeiter:in** und Schreibrechte für die Zeile. Ist die Zeile [gesperrt](#gemeinsam-arbeiten), warte bis zum Ende der Bearbeitung. Löse zuerst Verknüpfungen, die aus anderen Zeilen auf den Datensatz zeigen. Verweist ein Zugriffsfilter auf die Zeile, muss die Administration zuerst den Filter anpassen.

### Kanban-Karten nach verknüpften Datensätzen gruppieren

Auf einem Board für die Saalbelegung entspricht jede Karte einer Filmvorstellung und jede Spalte einem Kinosaal.

1. Lege in der Tabelle **Kinosäle** für jeden Saal eine Zeile an.
2. Erstelle in der Tabelle der Vorstellungen eine Spalte **Kinosaal** vom Typ **Verknüpfung zu einem Datensatz** mit **Kinosäle** als Zieltabelle.
3. Wähle beim Anlegen oder Bearbeiten des Kanban-Boards unter **Gruppieren nach** die Spalte **Kinosaal**.

Jeder für dich sichtbare Saal hat eine eigene Spalte, auch wenn dort noch keine Vorstellung eingeplant ist. Fügst du einen Saal in **Kinosäle** hinzu, erscheint er auf dem Board. Du kannst auch eine Verknüpfung verwenden, die auf die Quelltabelle selbst zeigt.

Unter **Ohne Zuordnung** stehen Karten ohne Auswahl oder ohne sichtbare Verknüpfung. Wenn dir der Zugriff auf eine verknüpfte Zeile fehlt, bleibt die Verknüpfung beim Umsortieren innerhalb dieser Spalte erhalten. Verschiebst du die Karte in eine andere Spalte, ersetzt du die bisherige Verknüpfung. Für die Zielzeile genügen Leserechte.

### Kanban-Spalten verschieben

Ziehe als Arbeitsplatzadministrator:in eine Spalte am Griff neben der Überschrift nach links oder rechts. Das geht auch mit leeren Spalten und **Ohne Zuordnung**. Mit der Tastatur erreichst du den Griff über **Tab**. Drücke die **Leertaste**, verschiebe die Spalte mit **←** oder **→** und drücke erneut die **Leertaste**. Mit **Esc** brichst du ab.

Das Board speichert die **Spaltenreihenfolge** für alle. Andere Boards und die Reihenfolge der Karten bleiben unverändert. Wechselst du unter **Gruppieren nach** zu einer anderen Spalte, übernimmt das Board zunächst die Reihenfolge der Auswahloptionen oder der verknüpften Zeilen.

### Abhängigkeiten im Gantt-Diagramm anzeigen

1. Lege in der Quelltabelle eine Spalte vom Typ **Verknüpfung zu einem Datensatz** an. Wähle als Zieltabelle dieselbe Tabelle.
2. Wähle beim Anlegen oder Bearbeiten des Gantt-Diagramms unter **Vorgänger** diese Spalte.
3. Öffne die [Detailkarte](#einträge-öffnen-und-bearbeiten) der nachfolgenden Aufgabe und wähle **Bearbeiten**. Wähle in der Verknüpfung die Aufgabe aus, die zuerst erledigt werden soll, und speichere die Änderung.

Der Pfeil führt vom Vorgänger zur nachfolgenden Aufgabe. Er erscheint, wenn beide Aufgaben für dich sichtbar und eingeplant sind. Eine Aufgabe kann einen Vorgänger haben und selbst Vorgänger mehrerer Aufgaben sein. Verknüpfungen einer Aufgabe mit sich selbst bleiben ausgeblendet.

### Gantt-Balken verschieben und die Dauer ändern

Ab der Rolle **Bearbeiter:in** kannst du eine ungesperrte Aufgabe direkt im Diagramm bearbeiten. Du brauchst vor und nach der Änderung Lese- und Schreibrechte für die Zeile.

| Ziehe an dieser Stelle | Wirkung                                                      |
| ---------------------- | ------------------------------------------------------------ |
| Mitte des Balkens      | Die ganze Aufgabe verschiebt sich. Ihre Dauer bleibt gleich. |
| Linker Rand            | Der Beginn ändert sich, das Ende bleibt fest.                |
| Rechter Rand           | Das Ende ändert sich, der Beginn bleibt fest.                |
| Raute                  | Der Meilenstein verschiebt sich. Seine Dauer bleibt 0.       |

Mit **Esc** brichst du das Ziehen ab. Mit **Tab** erreichst du den Balken, seine Ränder oder die Raute. Drücke **←** oder **→**, um die gewählte Stelle zu verschieben.

Ganztägige Aufgaben verschiebst du in ganzen Tagen. Mit Uhrzeit beträgt ein Schritt 15 Minuten ab der bisherigen Zeit, zum Beispiel von 09:10 Uhr auf 09:25 Uhr. Hat nur eines von zwei Datumsfeldern eine Uhrzeit, lässt sich dieser Rand in Viertelstunden verschieben. Der andere Rand und der ganze Balken bewegen sich dann in Tagen.

Verwendet die Ansicht eine **Dauer**, passt sich diese beim Ziehen an einem Rand an. So kannst du eine einstündige Aufgabe auch ohne Startzeit am rechten Rand um 15 Minuten verlängern. Beim Kürzen bleibt mindestens ein Tag für ganztägige Aufgaben oder eine Viertelstunde für Aufgaben mit Uhrzeit. Kürzere Zeiträume gibst du in der [Detailkarte](#einträge-öffnen-und-bearbeiten) ein.

Beim Loslassen speicherst du die Änderung in der Quelltabelle. Fortschritt und Verknüpfungen bleiben erhalten. Abhängige Aufgaben behalten ihre Termine.

### Termine und Karten verschieben

Zum Verschieben brauchst du Schreibrechte für die ungesperrte Zeile. Als Bearbeiter:in musst du die Zeile vor und nach der Änderung lesen und bearbeiten dürfen.

- Ziehe im **Kalender** einen Eintrag in der Monats- oder Jahresansicht auf einen Tag. Die Uhrzeit bleibt erhalten. Bei verknüpfter Uhrzeit kannst du den Eintrag in der Tages- oder Wochenansicht auf eine andere Stunde ziehen. Minuten und Sekunden bleiben erhalten. Ziehst du den Eintrag auf **Ganztägig**, löschst du die Uhrzeit. Um Datum und Uhrzeit genau einzugeben, öffne die [Detailkarte](#einträge-öffnen-und-bearbeiten) des Termins und wähle **Bearbeiten**.
- Ziehe auf dem **Kanban-Board** eine Karte an die gewünschte Stelle in derselben oder einer anderen Spalte. Die Lücke zeigt dir, wo du die Karte ablegst. Über das Pfeilsymbol auf der Karte verschiebst du sie mit **Nach oben** oder **Nach unten** um einen Platz. Wählst du im Menü eine andere Spalte, landet die Karte dort am Ende. Verschiebst du eine Karte nach **Ohne Zuordnung**, leerst du die Auswahl oder löst die Verknüpfung.

Die **Kartenreihenfolge** wird für alle auf diesem Board gespeichert. Die Reihenfolge in der Quelltabelle und auf anderen Boards bleibt gleich. Reines Umsortieren löst keine Automation aus und lässt sich über den Tabellenverlauf nicht rückgängig machen.

Verschiebst du eine Karte in eine andere Spalte, ändert sich die Auswahl oder die Verknüpfung in der Quelltabelle. Änderungen an Terminen im Kalender oder im Gantt-Diagramm betreffen Datum, Uhrzeit oder Dauer. Solche Änderungen erscheinen im [Änderungsverlauf](#eine-änderung-rückgängig-machen) und können eine [Automation](automation.md#zeilenereignisse) auslösen.

## Den Zeilenzugriff festlegen

Mit Administrationsrechten im Arbeitsplatz der Datenbank bestimmst du für jede Tabelle, welche Zeilen die einzelnen Rollen sehen und bearbeiten dürfen. Standardmäßig sind alle Zeilen freigegeben. Arbeitsplatzadministrator:innen und globale Administrator:innen können immer alle Zeilen lesen und bearbeiten.

| Regel                            | Wirkung                                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Benutzer:innen · Lesen**       | Welche Zeilen Benutzer:innen samt Anhängen lesen dürfen. Sie haben keine Schreibrechte.                 |
| **Bearbeiter:innen · Lesen**     | Welche Zeilen Bearbeiter:innen sehen. Diese Regel gilt unabhängig von der Leseregel für Benutzer:innen. |
| **Bearbeiter:innen · Schreiben** | Welche der lesbaren Zeilen Bearbeiter:innen anlegen, ändern und löschen dürfen.                         |

1. Öffne beim Anlegen **Neue Tabelle** oder wähle über einer bestehenden Tabelle **Zeilenzugriff**. Bei einer neuen Tabelle steht für Filter zunächst nur **Eigentümer:in** zur Verfügung. Weitere Bedingungen kannst du nach dem Anlegen der Spalten ergänzen.
2. Wähle je Regel **Alle Zeilen**, **Nur eigene Zeilen**, **Keine Zeilen** oder **Nach Filter**. Für einen vollständigen Schreibschutz wählst du bei **Bearbeiter:innen · Schreiben** die Option **Keine Zeilen**.
3. Bei **Nach Filter** legst du mindestens eine Bedingung fest. Kombiniere bei Bedarf mehrere Bedingungen mit [UND, ODER und Klammern](#zeilen-filtern). Wähle **Übernehmen**. Über **Filter** neben der Regel bearbeitest du die Bedingungen erneut.
4. Bitte andere, offene Änderungen vorab zu speichern. Eine Regeländerung beendet laufende Zeilensperren. Prüfe, ob bisher private Zeilen oder Anhänge sichtbar werden. Bestätige angezeigte Hinweise. Wähle bei einer bestehenden Tabelle **Speichern**.

![Zeilenzugriff mit getrennten Leseregeln für Benutzer:innen und Bearbeiter:innen sowie einer Schreibregel](../assets/datenbank-schreibschutz.png)

Beim Anlegen einer Zeile müssen die neuen Werte sowohl die Lese- als auch die Schreibregel erfüllen. Beim Ändern gilt das für den Zustand vor und nach der Änderung, beim Löschen für den bisherigen Zustand.

**Nur die Administration sieht die Bedingungen und Vergleichswerte.** Andere Konten sehen, welche Einschränkungen gelten. Als Bearbeiter:in siehst du die verfügbaren Aktionen pro Zeile. Ob die neuen Werte zulässig sind, prüft der Server beim Speichern. Die Zugriffsregeln gelten auch für Agenten, MCP und HTML-Seiten. Persönliche Filter schränken lediglich die eigene Ansicht ein.

### Wem gehört eine Zeile?

Berücksichtigt eine Regel die Eigentümerschaft, siehst du die schreibgeschützte Angabe **Eigentümer:in** in der Tabelle direkt nach **#** und in der [Detailkarte](#einträge-öffnen-und-bearbeiten) über den Spaltenwerten. schorn.ai ordnet jede neue Zeile automatisch dem Konto zu, das sie anlegt. Das gilt auch bei geteilten Tabellen und bei der Arbeit mit einem Agenten, dem HTML-SDK oder MCP. Eine spätere Bearbeitung durch eine andere Person ändert diese Zuordnung nicht.

![Adminansicht einer eingeschränkten Tabelle mit der Spalte „Eigentümer:in“ und einer nicht zugeordneten Zeile](../assets/datenbank-zeilenzugriff.png)

Bei älteren Zeilen zählt der erste Eintrag im Änderungsverlauf. Belegt er das ursprüngliche Anlegen, übernimmt schorn.ai das damalige Konto. Fehlt der Nachweis oder beginnt der Verlauf mit einer Bearbeitung oder Wiederherstellung, steht in der Spalte **Nicht zugeordnet**. Bei **Nur eigene Zeilen** bleiben solche Zeilen unsichtbar. Andere Regeln können sie freigeben. **Name unbekannt** bedeutet dagegen, dass die Zuordnung besteht, aber der Name fehlt.

In einem Zugriffsfilter vergleichst du **Eigentümer:in** oder eine Textspalte über **ist aktuelles Konto** oder **ist nicht aktuelles Konto** mit dem angemeldeten Konto. Bei einer Textspalte zählt die Konto-ID. Leere Werte und fehlende Zuordnungen erfüllen keinen der beiden Vergleiche. Verwende **Eigentümer:in**, wenn die Zuordnung vor Änderungen durch Bearbeiter:innen geschützt sein muss.

Der Zeilenzugriff gilt auch für Anhänge und Sperren. Du kannst nur sichtbare Datensätze als Ziel einer Verknüpfung auswählen. Wenn du eine verknüpfte Zeile nicht mehr sehen darfst, erhältst du über die Verknüpfung weder ihren Inhalt noch ihre ID. Das gilt auch im Änderungsverlauf. Bereits gelesene Daten, heruntergeladene Dateien und frühere Chatnachrichten bleiben nach einer Einschränkung erhalten.

## Den passenden Spaltentyp wählen

| Spaltentyp                                     | Eingabe und Anzeige                                                                                                                                                                                               |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zahl, Währung, Prozent                         | Gib den vollständigen Wert ein. Für 25 % gibst du 25 ein. Bei Währung sind Euro und zwei feste Nachkommastellen voreingestellt.                                                                                   |
| Einzeiliger Text, mehrzeiliger Text (Markdown) | Wähle einzeiligen Text für kurze Angaben und Markdown für längere, formatierte Texte.                                                                                                                             |
| Telefonnummer, E-Mail-Adresse, Webadresse      | Gib die Nummer mit Vorwahl, eine E-Mail-Adresse oder eine vollständige HTTP- oder HTTPS-Adresse ein.                                                                                                              |
| Kontrollkästchen                               | Halte eine Ja/Nein-Entscheidung fest.                                                                                                                                                                             |
| Auswahl                                        | Schreibe jede Option in eine eigene Zeile. Aktiviere bei Bedarf **Mehrfachauswahl erlauben**.                                                                                                                     |
| Sternebewertung                                | Klicke auf einen der fünf Sterne. Mit **Halbe Sterne erlauben** wählst du links am vierten Stern 3,5 und rechts 4. Die Pfeiltasten ändern die Bewertung in denselben Schritten. **Zurücksetzen** setzt sie auf 0. |
| Anhang                                         | Eine Datei oder bei Mehrfachauswahl bis zu zehn Dateien mit jeweils höchstens 20 MiB. **Nur Bilder erlauben** beschränkt die Auswahl auf PNG, JPEG, GIF, WebP und AVIF.                                           |
| Datum, Uhrzeit, Dauer                          | Wähle Datum oder Uhrzeit. Gib eine Dauer in ganzen Sekunden ein. Die Vorschau zeigt Stunden, Minuten und Sekunden.                                                                                                |
| Verknüpfung zu einem Datensatz                 | Lege eine Zieltabelle derselben Datenbank fest. In der Zelle wählst du eine Zeile dieser Tabelle aus.                                                                                                             |

Die Markdown-Vorschau in Tabellenzellen zeigt bei Bildern den Alternativtext. Sie ruft keine externen Bilder ab.

Für Zahl, Währung und Prozent kannst du **Standardwert**, **Minimum** und **Maximum** unabhängig festlegen. Der Standardwert gilt für neue Zeilen. Eine geleerte Zelle bleibt leer.

Unter **Spalte bearbeiten** kannst du für Zahl, Währung und Prozent **Tausendertrennzeichen anzeigen** ausschalten, etwa für Jahreszahlen. Die Einstellung ändert nur die Anzeige der gesamten Spalte. Werte und Sortierung bleiben erhalten.

Die Vorschau verwendet die eingestellte Sprache. Mit einer festen Anzahl an Nachkommastellen rundet sie kaufmännisch. **Anzeigeeinheit** kürzt auf Tausend (k), Million (M) oder Milliarde (G). Bei zwei Nachkommastellen und Tausend erscheint 12 345 auf Deutsch als 12,35k. Der gespeicherte Wert bleibt vollständig erhalten.

Nach dem Speichern der Zelle können alle mit Lesezugriff auf die Zeile den Anhang über seinen Dateinamen öffnen. Ungespeicherte Uploads verfallen nach einer Stunde.

## Datum und Uhrzeit gemeinsam bearbeiten

Verknüpfst du eine Datumsspalte mit einer Uhrzeitspalte, kannst du beide Werte in derselben Zelle bearbeiten und die Uhrzeit bei Bedarf später ergänzen.

1. Lege als Arbeitsplatzadministrator:in eine Spalte vom Typ **Datum** an oder öffne **Spalte bearbeiten** bei einer vorhandenen Datumsspalte.
2. Wähle unter **Uhrzeit verknüpfen** eine freie Uhrzeitspalte derselben Tabelle oder **Neue Uhrzeitspalte anlegen**. Den vorgeschlagenen Namen kannst du ändern. Wähle **Speichern**.
3. Öffne als Bearbeiter:in die gemeinsame Zelle. Wähle das Datum und bei Bedarf **Uhrzeit hinzufügen**. Mit **Speichern** übernimmst du beide Werte zusammen.

Ohne Uhrzeit gilt ein Datum als ganztägig. **00:00** bedeutet Mitternacht. Das Kreuz im Zeitfeld entfernt nur die Uhrzeit. Löschst du nur das Datum, bleibt die Uhrzeit erhalten. Die Sortierung der gemeinsamen Zelle berücksichtigt zuerst den Tag und dann die Uhrzeit. Beim Gruppieren bleiben alle Einträge eines Tages zusammen.

Die Verknüpfung gilt für die ganze Tabelle. Jede Uhrzeitspalte kann zu einer Datumsspalte gehören. Mit **Keine Uhrzeit** in den Einstellungen der Datumsspalte löst du die Verknüpfung und behältst beide Spalten mit ihren Werten. Löschst du eine der beiden Spalten, bleibt die andere samt ihren Werten erhalten.

## Zeilen filtern

Mit Lesezugriff kannst du die sichtbaren Zeilen einer Tabelle filtern. Der Filter gilt nur für deine Ansicht.

1. Öffne **Filter** über der Tabelle oder wähle an einer Spaltenüberschrift **Nach dieser Spalte filtern**.
2. Wähle eine Spalte und einen Vergleich aus. Gib je nach Vergleich einen Wert an.
3. Über **Bedingung hinzufügen** verknüpfst du bis zu 20 Bedingungen mit **UND** oder **ODER**. Du kannst dieselbe Spalte mehrfach verwenden.
4. Prüfe die Vorschau und wähle **Übernehmen**. Die Trefferzahl über der Tabelle zählt jede passende Zeile einmal, auch wenn sie in mehreren Gruppen erscheint.

**UND hat Vorrang vor ODER.** Soll beispielsweise die erste Bedingung immer gelten und zusätzlich die zweite oder dritte zutreffen, verwende `1 UND (2 ODER 3)`. Öffne **Klammern**, wähle unter **Von Bedingung** die **2** und unter **Bis Bedingung** die **3** und klicke auf **Einklammern**.

Klammerbereiche dürfen ineinander liegen, sich aber nicht überkreuzen. Über das Kreuz beim jeweiligen Bereich entfernst du beide Klammern. Die Bedingungen bleiben erhalten.

Die Tabelle filtert vor dem Sortieren und Gruppieren. Bei Text und Dateinamen spielt die Groß- und Kleinschreibung keine Rolle. Der Suchtext darf bis zu 500 Zeichen lang sein. Bei Zahlen zählt der vollständige gespeicherte Wert. Leere Zellen findest du nur mit der Bedingung **ist leer**. Die Zahl **0** und die Antwort **Nein** sind eigene Werte.

Du kannst auch nach ausgeblendeten Spalten filtern. Datum und Uhrzeit wählst du getrennt aus, selbst wenn beide in einer Zelle stehen. Die Ansicht überspringt Bedingungen, die nach einer Änderung der Tabelle nicht mehr zur Spalte passen oder deren Spalte gelöscht wurde.

Um wieder alle Zeilen zu sehen, wähle **Filter → Alle entfernen → Übernehmen**. Mit dem Kreuz kannst du auch einzelne Bedingungen entfernen. **Abbrechen** behält die bisherigen Filter bei.

## Tabellenansicht anpassen

Klicke auf eine **Spaltenüberschrift**. Wähle unter **Sortieren** die Richtung **Aufsteigend** oder **Absteigend**. Mit **Sortierung aufheben** stellst du die Reihenfolge der Erstellung wieder her.

Wähle an einer Spaltenüberschrift **Gruppieren** oder **Gruppierung aufheben**. Bei einer Mehrfachauswahl erscheint dieselbe Zeile in jeder zutreffenden Gruppe. Für Zahlen, Währungen, Prozentwerte, Dauer, Uhrzeit, Markdown und Anhänge steht die Gruppierung nicht zur Verfügung.

Unter **Ansicht** über der Tabelle blendest du Spalten mit den Schaltern ein oder aus. Ziehe eine Spalte am Griff links an die gewünschte Stelle. Mit **Standard** zeigst du alle Spalten in ihrer ursprünglichen Reihenfolge an. Wähle **Übernehmen**, um die Tabelle mit dieser Auswahl anzusehen. Die Daten und Zugriffsrechte bleiben unverändert. Auch nach dem Ausblenden einer Spalte bleibt ihre Sortierung oder Gruppierung aktiv.

Um eine verknüpfte Uhrzeit nur in deiner Ansicht als eigene Spalte zu sehen, aktiviere unter **Ansicht** bei der Datumsspalte den Schalter **„Uhrzeit“ getrennt anzeigen**. Der Schalter zeigt den Namen der verknüpften Spalte. Wähle **Übernehmen**. Beide Spalten öffnen denselben Dialog. Ein Klick in die Uhrzeitspalte setzt den Fokus direkt ins Zeitfeld.

Mit **Ansicht speichern** speicherst du Filter, Sortierung, Gruppierung, Sichtbarkeit, Spaltenreihenfolge und die Darstellung verknüpfter Spalten für dein Konto und den aktuellen Tabellenreiter. **Zurücksetzen** verwirft ungespeicherte Änderungen an der Ansicht. Neue Spalten erscheinen in gespeicherten Ansichten rechts und sind zunächst sichtbar. Verknüpfte Uhrzeiten erscheinen standardmäßig beim Datum.

## Gemeinsam arbeiten

Änderungen anderer Personen erscheinen automatisch in der geöffneten Ansicht. Während die App neue Daten lädt, bleibt die Ansicht sichtbar. Der Realtime-Dienst schickt deiner offenen Ansicht nur dann eine Aktualisierung, wenn sich der für dein Konto sichtbare Stand oder dein Zugriff geändert hat. Die Nachricht enthält keine Zeileninhalte. Änderungen und Sperren an verborgenen Zeilen lösen keine Meldung aus.

Wenn du den Browser-Tab wechselst oder die Verbindung abbricht, blendet die App die Tabelle aus. Nach deiner Rückkehr prüft sie den Zugriff erneut und lädt verpasste Änderungen nach. Erst dann zeigt sie die Tabelle und deine Eingaben wieder an.

Kann die App die Tabelle nach zehn Sekunden noch nicht anzeigen, wähle **Erneut versuchen**. So stellst du die Verbindung wieder her, ohne den Tab neu zu laden.

Offene Entwürfe gehen verloren, wenn du den Tab schließt, die Seite neu lädst, das Konto wechselst oder Zugriffsrechte verlierst. Auch wenn jemand in derselben Datenbank eine Tabelle anlegt, entfernt oder ihre Zugriffsregeln ändert, können Entwürfe in anderen Tabellen verloren gehen.

Sobald du eine Zelle zum Bearbeiten öffnest oder in der [Detailkarte](#einträge-öffnen-und-bearbeiten) **Bearbeiten** wählst, sperrt die App die ganze Zeile. Schloss und Profilbild zeigen anderen in der Tabelle, wer sie gerade bearbeitet. Andere Zeilen bleiben frei. **Speichern** oder **Abbrechen** gibt die Zeile wieder frei. Der aktive Editor erneuert die Sperre alle 20 Sekunden. In einem pausierten Tab oder bei einem Verbindungsabbruch läuft sie 60 Sekunden nach der letzten Erneuerung aus.

Beim Fortsetzen prüft die App die Sperre und fordert bei Bedarf eine neue an. Bis dahin bleibt **Speichern** gesperrt. Bearbeitet gerade jemand anderes die Zeile, behältst du deinen Entwurf und kannst später **Erneut versuchen** wählen.

- **Einzelne Zelle** – Hat sich der Wert der Zelle oder die zugehörige Uhrzeit geändert, zeigt die App den aktuellen Wert an. Zum Überschreiben musst du **Aktuellen Wert mit meinem Entwurf überschreiben** bestätigen und anschließend **Speichern** wählen. Mit **Abbrechen** behältst du den gespeicherten Wert.
- **Detailkarte** – Hat sich die Zeile inzwischen geändert, bleibt **Speichern** gesperrt. Kopiere deine Eingaben, bevor du den Entwurf abbrichst. Öffne den Eintrag erneut und prüfe die aktuellen Werte, bevor du deine Änderungen übernimmst.

Hat sich eine Spalte während der Eingabe geändert oder wurde sie entfernt, kann die App das Speichern blockieren. Kopiere deine Eingaben, bevor du den Dialog schließt. Öffne ihn erneut und prüfe, welche Eingaben noch zu den aktuellen Spalten passen.

Gesperrte Zeilen kannst du erst nach der Bearbeitung [löschen](#einen-eintrag-löschen). **Spalte löschen** entfernt auch alle Werte dieser Spalte.

## Eine Änderung rückgängig machen

Für den **Änderungsverlauf** brauchst du mindestens die Rolle **Bearbeiter:in**, für die Rücknahme zusätzlich Schreibrechte. Bei der Leseregel **Alle Zeilen** siehst du den gesamten Zeilenverlauf, bei **Nur eigene Zeilen** nur den deiner eigenen Zeilen. Bei **Nach Filter** oder **Keine Zeilen** bleibt der Verlauf der Administration vorbehalten, weil frühere Werte außerhalb deiner Leserechte liegen können.

1. Öffne den gewünschten Tabellenreiter und wähle oben rechts das Uhrsymbol **Änderungsverlauf**.
2. Suche die Änderung anhand von Zeitpunkt, Person und früheren Werten. Bei Änderungen durch einen schorn.ai-Agenten steht neben der Person auch der Agent. Unter **Ältere Änderungen** blätterst du zurück.
3. Wähle beim passenden Eintrag **Rückgängig**, prüfe die Änderungen und bestätige. Hat ein Vorgang mehrere Zellen geändert, werden sie gemeinsam zurückgesetzt. Die Rücknahme erscheint als neuer Eintrag.

Wurde eine betroffene Zelle später erneut geändert, schützt die App diese Eingabe. Das gilt auch, wenn jemand inzwischen wieder denselben Wert eingetragen hat. Du kannst im Verlauf zuerst die neuere Änderung zurücknehmen und danach die ältere. Spätere Änderungen an anderen Zellen bleiben erhalten.

Du kannst auch hinzugefügte oder gelöschte Zeilen zurücknehmen. Für Änderungen an Spalten brauchst du Administrationsrechte im Arbeitsplatz. Dabei vergleicht die App alle Einstellungen der betroffenen Spalten. Gesperrte Zeilen, fehlende Verknüpfungen oder Werte, die nicht mehr zur Spalte passen, können eine Rücknahme verhindern.

Der Verlauf erfasst Änderungen an Zeilen und Spalten ab Einführung der Funktion. Gespeicherte Anhänge bleiben für die Wiederherstellung erhalten. **Datenbank bearbeiten → Datenbank löschen** entfernt die gesamte Datenbank samt Tabellen und Verlauf endgültig. Verbundene Agenten verlieren den Zugriff.

## Eine Tabelle im HTML-Dashboard nutzen

Mit dem [schorn.ai SDK](documents/sdk.md) kann eine HTML-Seite in einer Dokumentenablage Tabellenzeilen lesen und Live-Änderungen abonnieren. Verwende die IDs aus dem Tabellenlink `/app/databases/{databaseId}?table={tableId}` in `schornai-manifest.json`. Das Manifest legt für jede Tabelle fest, ob die Seite nur lesen, vor jeder Änderung nachfragen oder nach einmaliger Freigabe automatisch schreiben darf.

Die App prüft bei jedem Aufruf die Rechte der Person, die das Dashboard geöffnet hat. Änderungen benötigen Schreibrechte für die Tabelle, beachten Zeilensperren und können [Automationen](automation.md#zeilenereignisse) auslösen. Eine ausgeblendete Spalte bleibt über die freigegebene Tabelle lesbar.

Gespeicherte Änderungen sehen alle, die auf die jeweilige Zeile zugreifen dürfen. Im [SDK-Protokoll der offenen Vorschau](documents/sdk.md#eine-tabellenänderung-prüfen) kannst du bei `table.update` die bisherigen und neuen Werte vergleichen. Der [Änderungsverlauf](#eine-änderung-rückgängig-machen) bleibt auch nach dem Schließen des Dashboards verfügbar.

## Einen Agenten verbinden

Wähle im [Rolleneditor](../agent/edit/rollen.md#datenbank-anbinden) **Werkzeuge → Datenbank anbinden**. Gib entweder **Alle aktuellen und künftigen Tabellen** oder einzelne Tabellen frei. Pro Tabelle ist nur eine Regel zulässig. Wähle **Nur lesen**, **Vor Änderungen nachfragen** oder **Lesen und schreiben**. Die letzte Einstellung erlaubt auch das Löschen von Zeilen ohne Rückfrage. Die Rechte der Person im Chat gelten bei jedem Aufruf.

Um Datensätze zu verknüpfen, benötigt der Agent Lesezugriff auf die Zieltabelle und die Zeilen-ID des Zieldatensatzes.

Solange eine Verbindung besteht, ersetzt sie für diese Rolle die allgemeinen Datenbankwerkzeuge des Plattformzugriffs. Beauftragst du über diesen Agenten einen weiteren Agenten, gelten für dessen Aktionen seine eigenen Tabellenrechte und [Freigaberegeln](../agent/chat/freigaben.md#datenbankzeilen) innerhalb deiner Zugriffsrechte. Nach Entfernen der letzten Verbindung kann wieder ein umfassenderer Plattformzugriff gelten.

## Eine Automation mit einer Zeile starten

Unter [Apps → Automationen → Auslöser → Datenbank](automation.md#zeilenereignisse) wählst du die Tabelle und bestimmst, ob neue, geänderte oder gelöschte Zeilen einen Chat starten. Die Nachricht enthält die IDs des betroffenen Datensatzes und der Änderung. Damit der Agent die aktuellen Werte lesen kann, verbinde ihn mit der Tabelle.

Deine Automation reagiert nur auf Zeilen, die du lesen darfst. Bei **Nur eigene Zeilen** gilt für Löschungen die bisherige Zuordnung. Bei **Nach Filter** muss die Zeile noch vorhanden sein und den Lesefilter erfüllen. Eine Löschung löst dann keinen Chat aus.

Auch Änderungen durch Agenten zählen. Ausgenommen sind XRAG-Importe und Änderungen aus Chats, die selbst durch ein Zeilenereignis gestartet wurden.

## Datenbank als XRAG übertragen

Als Arbeitsplatzadministrator:in kannst du über das Infosymbol **XRAG exportieren** wählen. Das Archiv enthält die gesamte Datenbank mit allen aktuellen Tabellen, gemeinsamen Ansichten, Zeilen, Verknüpfungen und gespeicherten Anhängen. Der Änderungsverlauf, laufende Zeilensperren und persönliche Tabelleneinstellungen bleiben am bisherigen Arbeitsplatz. Die globale ID findest du unter **Datenbank bearbeiten → Einstellungen**.

Wähle **Zu XRAG-Paket hinzufügen**, um auch verbundene Agenten auszuwählen. Eine eigene Automation kannst du über ihre Infoansicht ergänzen. Beim [Import in einen gemeinsamen Arbeitsplatz](../settings/xrag.md#datenbanken-mit-agenten-und-automationen-übertragen) bleiben die Verbindungen und die Tabellenfreigaben erhalten. Importierst du einen Agenten oder eine Automation separat, müssen die zugehörige Datenbank und die ausgewählten Tabellen bereits am Ziel vorhanden sein.

**Das Archiv enthält auch private Zeilen.** Der Import übernimmt alle Zugriffsregeln. Importierte Zeilen haben keine Eigentümer:innen. Bei **Nur eigene Zeilen** sind sie deshalb für die betroffene Rolle unsichtbar. Prüfe vor dem Import, welche anderen Regeln Zugriff gewähren.

Alle Tabellendaten einschließlich Struktur dürfen zusammen höchstens 64 MiB je XRAG-Paket belegen. Anhänge zählen separat zum Archivlimit.

**Wenn du das Ersetzen bestätigst, überschreibst du die gesamte Zieldatenbank. Auch ihr Änderungsverlauf geht verloren.** Sichere den aktuellen Stand vorab per Einzelexport. Bei gesperrten Zeilen musst du warten, bis die Bearbeitung abgeschlossen ist.

## Plattform-MCP und Agentenwerkzeuge

Der [Plattformzugriff](../agent/edit/plattformzugriff.md) über `/mcp` erfordert die angegebene Mindeststufe und die passende Rolle im betroffenen Arbeitsplatz. OAuth-Zustimmung oder Agentenkonfiguration können den Zugriff weiter einschränken.

| Werkzeug                                                                                                                   | Mindeststufe | Zweck und Grenzen                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform_databases_list`, `platform_database_read`                                                                        | `user`       | Zugängliche Datenbanken auflisten und Tabellen, Spalten, gemeinsame Ansichten und IDs einer Datenbank lesen.                                                            |
| `platform_database_rows`                                                                                                   | `user`       | Zeilen lesen, filtern, per ID auswählen oder nach Text suchen. Standardmäßig 25, höchstens 100 Zeilen pro Seite. Mit `nextOffset` fortsetzen.                           |
| `platform_database_kanban_order`                                                                                           | `user`       | Reihenfolge der sichtbaren Spalten und Karten eines Boards lesen. Höchstens 100 Karten pro Seite.                                                                       |
| `platform_database_attachment_download`                                                                                    | `user`       | Noch verknüpften Anhang in Blöcken von bis zu 48 KiB laden. Jeden Block aus Base64 dekodieren und mit `nextOffset` in Bytes fortfahren.                                 |
| `platform_database_attachment_upload`                                                                                      | `editor`     | Bis 1 MiB pro Datei hochladen. Die zurückgegebenen Dateiangaben anschließend mit einem Zeilenwerkzeug speichern.                                                        |
| `platform_database_row_add`, `platform_database_row_update`, `platform_database_row_delete`                                | `editor`     | Eine Zeile anlegen, angegebene Zellen ändern oder die Zeile löschen. Sperren und Verknüpfungen gelten auch hier.                                                        |
| `platform_database_kanban_move`                                                                                            | `editor`     | Eine Karte innerhalb der Spalte oder in eine andere Spalte verschieben. Erfordert eine ungesperrte Zeile und Schreibrechte vor und nach dem Verschieben.                |
| `platform_database_gantt_move`                                                                                             | `editor`     | Eingeplante Aufgabe im Gantt-Diagramm verschieben oder ihre Dauer ändern. Erfordert eine ungesperrte Zeile und Schreibrechte vor und nach der Änderung.                 |
| `platform_database_changes`                                                                                                | `editor`     | Verlauf einer Tabelle mit früheren Werten, Person und ggf. Agent lesen. Standardmäßig 50, höchstens 100 Einträge pro Aufruf. Mit `offset` weiterblättern.               |
| `platform_database_row_undo`                                                                                               | `editor`     | Einen Zeilenvorgang über die `changeId` aus dem Verlauf zurücknehmen. Spätere Änderungen an anderen Zellen bleiben erhalten.                                            |
| `platform_database_column_undo`                                                                                            | `workspace`  | Einen Spaltenvorgang über die `changeId` zurücknehmen. Die wiederhergestellte Struktur muss zu den vorhandenen Daten passen.                                            |
| `platform_database_save`, `platform_database_delete`                                                                       | `workspace`  | Datenbank anlegen, Einstellungen ändern oder die Datenbank samt Inhalt löschen. Der Arbeitsplatz bleibt fest.                                                           |
| `platform_database_table_add`                                                                                              | `workspace`  | Leere Tabelle anlegen. Ohne Einschränkungen gelten alle Zeilen als freigegeben.                                                                                         |
| `platform_database_view_save`, `platform_database_view_delete`                                                             | `workspace`  | Gemeinsame Ansicht einer Tabelle anlegen, bearbeiten oder für alle löschen. Erfordert Administrationsrechte im Arbeitsplatz der Datenbank.                              |
| `platform_database_kanban_columns`                                                                                         | `workspace`  | Spalten eines Kanban-Boards für alle neu anordnen. Erfordert Administrationsrechte im Arbeitsplatz der Datenbank und die bisherige Reihenfolge.                         |
| `platform_database_table_row_access`                                                                                       | `workspace`  | Leseregeln beider Rollen und die Schreibregel für Bearbeiter:innen setzen.                                                                                              |
| `platform_database_column_save`, `platform_database_column_delete`                                                         | `workspace`  | Spalten anlegen, kompatible Änderungen speichern oder die Spalte samt Werten löschen.                                                                                   |
| `platform_chat_send`, `platform_chat_voice_send`, `platform_chat_submit_batch`, `platform_chat_retry`                      | `user`       | Text, Sprache oder einen Stapel an einen zugänglichen Agenten senden oder einen eigenen Chat erneut starten. Für jede Aktion gelten die Freigaberegeln des Zielagenten. |
| `platform_agent_get`                                                                                                       | `user`       | Konfiguration eines zugänglichen Agenten einsehen.                                                                                                                      |
| `platform_agent_create`, `platform_agent_update`                                                                           | `workspace`  | Verbindungen unter `roles[].databaseMounts` konfigurieren. Erfordert Administrationsrechte im Agenten-Arbeitsplatz und Zugriff auf die ausgewählten Tabellen.           |
| `platform_favorites_get`, `platform_favorites_update`, `platform_view_preferences_get`, `platform_view_preferences_update` | `user`       | Eigene Favoriten und persönliche Tabelleneinstellungen lesen oder speichern. Dadurch entstehen keine zusätzlichen Rechte.                                               |

Mit `platform_database_read` siehst du bei Rollenregeln die Zugriffsarten unter `accessModes`. Die vollständigen Bedingungen unter `rowAccess` erhältst du nur mit Administrationsrechten und der passenden Werkzeugstufe. Übergib bei `platform_database_table_row_access` die `databaseId`, die `tableId` und alle drei Regeln in `rowAccess`. Du kannst die Regeln auch beim Anlegen mit `platform_database_table_add` setzen. Filter dürfen dann nur `$owner` verwenden, da die Tabelle noch keine Spalten hat. Das folgende Beispiel lässt Benutzer:innen alle Zeilen lesen und beschränkt Bearbeiter:innen beim Schreiben auf ihre eigenen Zeilen.

```json
{
  "rowAccess": {
    "userRead": { "mode": "all" },
    "editorRead": { "mode": "all" },
    "editorWrite": { "mode": "own" }
  }
}
```

Wähle für `mode` jeweils `all`, `own`, `none` oder `filter`. Bei `filter` gib zusätzlich `filters` mit einer bis 20 Bedingungen wie bei der Zeilenabfrage an. Nur in Zugriffsregeln kannst du für `columnId: "$owner"` oder eine Textspalte `isCurrentUser` oder `isNotCurrentUser` ohne `value` verwenden. Beide vergleichen mit der Konto-ID. Eigentümer:innen werden automatisch zugeordnet.

Ältere Tabellen verwenden möglicherweise noch `ownRowsOnly` und `editorsReadOnly`. Die erste Einstellung beschränkt beide Rollen auf eigene Zeilen, die zweite sperrt Schreibvorgänge für Bearbeiter:innen. Beim nächsten Speichern mit `rowAccess` ersetzt du die bisherigen Einstellungen vollständig. Die alten Felder kannst du nur für Tabellen ohne gespeicherte Rollenregeln und ohne gleichzeitige Angabe von `rowAccess` setzen.

Zeilenabfragen, Suche, Anhänge und Änderungen beachten die Zugriffsregeln. Nutzt du als Bearbeiter:in über MCP oder einen Agenten die niedrigere Stufe `user`, müssen beide Leseregeln die Zeile freigeben. Für Bearbeiter:innen ist der Zeilenverlauf bei `editorRead.mode` gleich `filter` oder `none` gesperrt. Die Schreibregel gilt auch für Rücknahmen.

Bei `platform_database_rows` und bei `database-read` für direkt verbundene Agenten kannst du `filters` mit `search` und `rowId` kombinieren. Die Werkzeuge werten den Filter vor der Seiteneinteilung aus. Verwende beim Weiterblättern dieselben Bedingungen und übergib `nextOffset` als `offset`.

Übergib `filters` zusammen mit `databaseId` und `tableId`. Für die [Verknüpfung `1 UND (2 ODER 3)`](#zeilen-filtern) setzt du `open: 1` bei der zweiten und `join: "or"` sowie `close: 1` bei der dritten Bedingung.

Die Liste enthält bis zu 20 Bedingungen. Lass `join` bei der ersten Bedingung weg. Ab der zweiten wählst du mit `join` die Verknüpfung zur vorherigen Bedingung. Ohne Angabe gilt `"and"`. Für eine Alternative setzt du `"or"`. UND hat Vorrang vor ODER.

`open` zählt die öffnenden Klammern nach der Verknüpfung und vor der Bedingung, `close` die schließenden Klammern danach. Gib jeweils eine positive ganze Zahl an oder lass das Feld weg. Die Klammern müssen paarweise zusammenpassen. Du kannst bis zu 20 Ebenen verschachteln.

- `isEmpty` und `isNotEmpty` brauchen kein `value`. Nur `isEmpty` trifft auf leere Zellen zu.
- `equals` und `notEquals` gelten für alle Spaltentypen. Verwende bei einer Auswahl eine einzelne Option, bei einer Verknüpfung die Zielzeilen-ID und bei einem Kontrollkästchen `true` oder `false`. Bei der Mehrfachauswahl prüft `equals`, ob die angegebene Option ausgewählt ist.
- `contains` und `notContains` suchen nach einem Teil des Textes oder Dateinamens.
- `gt`, `gte`, `lt` und `lte` vergleichen mit `>`, `≥`, `<` und `≤`. Übergib Zahlen, Geldbeträge, Prozentwerte, Sterne und Dauer in Sekunden als Zahl, Datumswerte als `YYYY-MM-DD` und Uhrzeiten als `HH:mm` oder `HH:mm:ss`.

Lies vor dem Ändern oder Löschen einer Spalte mit `platform_database_read` die vollständige Spaltendefinition. Übergib diese unverändert als `expectedColumn` an `platform_database_column_save` oder `platform_database_column_delete`. Sende Änderungen separat in `column`. Bei einem Konflikt lies den aktuellen Stand erneut und prüfe die Unterschiede. Beim Anlegen einer Spalte lässt du `expectedColumn` und `column.id` weg.

Bei `platform_database_column_save` blendet `column.useGrouping: false` die Tausendertrennzeichen für Zahl, Währung und Prozent aus. Ohne diese Angabe gilt die sprachübliche Formatierung.

Für eine Datumsspalte verknüpft `platform_database_column_save` über `column.timeColumnId` eine freie Uhrzeitspalte derselben Tabelle. Alternativ legt `newTimeColumnName` auf der obersten Ebene die Uhrzeitspalte im selben Vorgang an. Lass beim Speichern der Datumsspalte beide Angaben weg, um die Verknüpfung zu lösen. Die Zeilenwerkzeuge lesen und schreiben weiterhin zwei Werte unter eigenen Spalten-IDs. Übergib Änderungen an beiden Werten in einem Aufruf. Mit `null` leerst du die jeweilige Zelle.

Bei [gemeinsamen Ansichten](#gemeinsame-ansichten-anlegen) liefert `platform_database_read` unter `tables[].views[]` die Definitionen samt `id` und `appUrl`. Zum Anlegen übergibst du an `platform_database_view_save` die `databaseId`, die `tableId` und ein Objekt `view` mit `name`, `kind` und den Spalten-IDs der Quelltabelle. Für den Titel ist `titleColumnId` optional.

| `kind`              | Felder in `view`                                                                              |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `calendar`          | `dateColumnId` für das Datum. Eine verknüpfte Uhrzeit wird automatisch berücksichtigt.        |
| `kanban`            | `groupColumnId` für eine Einfachauswahl oder eine Verknüpfung zu einem Datensatz.             |
| `timeline`, `gantt` | `startColumnId` für den Start und `endColumnId` für eine andere Datumsspalte oder eine Dauer. |

Für `gantt` kannst du zusätzlich `progressColumnId` für den Fortschritt in Prozent und `predecessorColumnId` für eine Verknüpfung zur selben Tabelle angeben. Um eine [Abhängigkeit](#abhängigkeiten-im-gantt-diagramm-anzeigen) zu setzen, übergib an `platform_database_row_update` die Zeilen-ID der nachfolgenden Aufgabe als `rowId`. Setze in `values` unter der ID der Verknüpfungsspalte die Zeilen-ID des Vorgängers. Mit `null` löst du die Verknüpfung. Die Termine bleiben dabei unverändert.

Beim Ändern sendest du zusätzlich die bisherige Definition mit `id` und ohne den Link `appUrl` als `expectedView`. In `view` stehen die vollständigen neuen Einstellungen. Zum Löschen mit `platform_database_view_delete` genügen `databaseId`, `tableId` und `expectedView`. Bei einem Konflikt lies die Ansicht erneut und prüfe die Änderungen.

Mit `platform_database_kanban_order` liest du über `databaseId`, `tableId` und `viewId` die Spalten (`columnOrder`) und Karten (`rowIds`) in der gespeicherten Reihenfolge. Übergib bei Bedarf `nextOffset` als `offset` für die nächste Seite der Karten. Gruppiere die Karten in dieser Reihenfolge nach dem Wert von `groupColumnId` aus `platform_database_rows`.

`columnOrder` enthält alle sichtbaren Spalten einschließlich leerer Spalten. Bei einer Auswahl stehen darin die Optionstexte, bei einer [Gruppierung nach verknüpften Datensätzen](#kanban-karten-nach-verknüpften-datensätzen-gruppieren) die Zeilen-IDs der Zieltabelle. Die zugehörigen Datensätze liest du mit `platform_database_rows` über `targetTableId` aus der Spaltendefinition. `null` steht für **Ohne Zuordnung**.

Zum [Verschieben von Spalten](#kanban-spalten-verschieben) übergibst du an `platform_database_kanban_columns` die `databaseId`, `tableId`, `viewId` und `groupColumnId`. Sende die gelesene `columnOrder` als `expectedOrder` und dieselben Werte einschließlich `null` jeweils einmal in der gewünschten Reihenfolge als `order`. Bei einem Konflikt lies die Reihenfolge erneut.

Zum Verschieben mit `platform_database_kanban_move` gib zusätzlich die `rowId` der Karte an. Verwende die Spalten-ID aus `groupColumnId` als einzigen Schlüssel in `expectedValues` und `values`. In `expectedValues` steht die bisherige Zuordnung, in `values` die neue. Bei einer Auswahl verwendest du den Optionstext, bei einer Verknüpfung die Zeilen-ID des sichtbaren Ziels. Für **Ohne Zuordnung** verwende `null`. Beim Umsortieren innerhalb einer Spalte sind beide Werte gleich. Setze `beforeRowId` auf die ID der sichtbaren Karte, vor der die verschobene Karte stehen soll, oder auf `null` für das Spaltenende.

Für eine [Änderung im Gantt-Diagramm](#gantt-balken-verschieben-und-die-dauer-ändern) übergibst du an `platform_database_gantt_move` die `databaseId`, `tableId`, `viewId` und `rowId`. Lies die Zeile zuerst mit `platform_database_rows`. Verwende in `expectedValues` und `values` die Spalten-IDs als Schlüssel.

- `expectedValues` enthält die bisherigen Werte für `startColumnId`, `endColumnId` und jede verknüpfte `timeColumnId`. Für leere Zellen gibst du `null` an.
- `values` enthält nur die zu ändernden Zeitangaben. Verwende `YYYY-MM-DD` für das Datum, `HH:mm` oder `HH:mm:ss` für die Uhrzeit und eine ganze Zahl ab 0 für die Dauer in Sekunden. Mit `null` leerst du eine Uhrzeit. Das Ende darf nicht vor dem Beginn liegen.

Um einen Balken mit zwei Datumsfeldern zu verschieben, ändere Beginn und Ende um denselben Zeitraum. Bei einer Dauer genügt es, den Beginn zu ändern. Soll das Ende dabei fest bleiben, passe die Dauer im selben Aufruf an. Bei einem Konflikt lies die Zeile erneut und prüfe die Änderungen.

Die Daten einer [Detailkarte](#einträge-öffnen-und-bearbeiten) liest du mit `platform_database_rows` über `databaseId`, `tableId` und `rowId`. In `columns` findest du die Spaltennamen und IDs, unter `rows[].values` die Werte nach Spalten-ID.

Mit `platform_database_row_update` änderst du eine ungesperrte Zeile. Übergib dieselben drei IDs und unter `values` nur die Felder, die du ändern möchtest. Schicke zusammengehörige Änderungen wie Datum und Uhrzeit eines Kalendertermins in einem Aufruf. Als Bearbeiter:in brauchst du vor und nach der Änderung Lese- und Schreibrechte für die Zeile.

Mit `platform_database_row_delete` und denselben drei IDs [löschst du den Eintrag](#einen-eintrag-löschen) aus der Quelltabelle und allen ihren Ansichten. Dafür brauchst du Lese- und Schreibrechte für die ungesperrte Zeile.

Die geöffnete Detailkarte, das Ziehen mit der Maus, der sichtbare Kalenderzeitraum und die Vergrößerung des Gantt-Diagramms gehören zur lokalen Browseransicht. MCP hat keinen Zugriff auf diese Darstellung.

Für Links liefern `platform_databases_list` und `platform_database_read` das Feld `appUrl`. Jede Tabelle hat einen eigenen Link mit `?table={tableId}`. Bei einer gemeinsamen Ansicht kommt `&view={viewId}` hinzu. Auch `platform_database_rows` und die Zeilenwerkzeuge zum Anlegen, Ändern und Löschen verlinken die Tabelle. Übernimm diesen Pfad unverändert. Eine einzelne Zeile hat keine eigene Seite.

Nur für `platform_view_preferences_get` und `platform_view_preferences_update` verwendest du `/app/databases/{databaseId}/{tableId}` als internen Schlüssel der Tabellenansicht. Das Feld `columns` enthält je Spalte `id` und `hidden` in der gewünschten Reihenfolge. Mit `separateTime: true` am Eintrag der Datumsspalte erscheint die verknüpfte Uhrzeit separat. Andernfalls gilt die Sichtbarkeit der Datumsspalte für beide Werte. Fehlende eigenständige Spalten erscheinen rechts und sichtbar. Mit `columns: []` stellst du die ursprüngliche Spaltenansicht wieder her.

Unter `preferences.filters` speicherst du dieselben Bedingungen für deine Tabellenansicht. Mit `filters: []` entfernst du sie. Nicht angegebene Einstellungen bleiben erhalten. Gespeicherte Filter wirken nur in deiner Ansicht. Werkzeuge und HTML-Dashboards lesen die für das Konto freigegebenen Zeilen unabhängig davon.

In einer verbundenen Agentenrolle lesen `database-list` und `database-read` ab **Benutzer:in** die freigegebene Struktur und Zeilen. Ab **Bearbeiter:in** können `database-add-row`, `database-update-row` und `database-delete-row` je nach Regel Zeilen anlegen, ändern oder löschen. Bei **Vor Änderungen nachfragen** ist pro Schreibvorgang eine [Freigabe](../agent/chat/freigaben.md#datenbankzeilen) nötig. Diese Werkzeuge übertragen keine Dateien und ändern weder Tabellenstruktur noch gemeinsame Ansichten. Die Rollenverbindung gibt nur aktuelle Zeilen frei. Frühere und gelöschte Werte bleiben damit geschützt. Die Änderungen des Agenten kannst du im Verlauf der App zurücknehmen.

Die Zeilensperre und ungespeicherte Entwürfe gehören zur Bearbeitungssitzung im Browser. Werkzeuge haben keinen Zugriff auf lokale Entwürfe. Sie schreiben jeweils in einem Vorgang und können fremde Sperren weder übernehmen noch freigeben. Der Realtime-Dienst benachrichtigt nur verbundene Ansichten. [SDK-Abonnements und Freigabedialoge](documents/sdk.md#zugehörige-mcp-werkzeuge) benötigen eine geöffnete HTML-Vorschau. Externe MCP-Clients können Zeilen erneut abrufen, aber derzeit keine Änderungen abonnieren.

Mit `platform_automation_save` richtest du [Zeilenereignisse](automation.md#plattform-mcp-und-agentenwerkzeuge) ein. Dafür brauchst du die Stufe `editor`, Bearbeitungsrechte im Arbeitsplatz des Agenten und Lesezugriff auf die Tabelle. Wähle `trigger.type: "database"`, `databaseId`, `tableId` und unter `events` die passenden Werte `created`, `updated` und `deleted`. Ein schorn.ai-Agent braucht zum Speichern deine Bestätigung.

Für den [XRAG-Transfer](../settings/xrag.md#zugehörige-mcp-werkzeuge) brauchst du die Stufe `workspace` und Administrationsrechte im jeweiligen Arbeitsplatz. Verwende `kind: "database"` und die lokale Datenbank-ID.

- `platform_xrag_identity_get` und `platform_xrag_identity_set` lesen bzw. ändern die globale ID. Beim Ändern muss die bisherige ID übereinstimmen.
- `platform_xrag_export` exportiert die gesamte Datenbank samt gemeinsamen Ansichten. `platform_xrag_related_objects` zeigt verbundene Agenten. `platform_xrag_saved_package_add` nimmt die Auswahl und ausdrücklich ausgewählte Verbindungen in ein eigenes Paket auf. `platform_xrag_saved_package_export` startet den Export, `platform_xrag_export_download` liefert nach Abschluss einen Downloadlink. Rollen mit direkter Datenbankverbindung können keine Datenbanken einzeln exportieren, ihre globale ID verwalten oder sie zu Paketen hinzufügen. Beim Export und Download gespeicherter Pakete brauchen sie deine Bestätigung.
- `platform_xrag_preview` prüft die Auswahl. `platform_xrag_import` übernimmt sie mit bestätigten Ersetzungen in einen administrierten Arbeitsplatz. Ein neuer Arbeitsplatz oder Pakete mit Modellen erfordern `platform_xrag_import_admin` mit globalen Administrationsrechten und der Stufe `admin`. Agenten brauchen für beide Importwerkzeuge deine Bestätigung.
