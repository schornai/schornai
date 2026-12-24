---
title: "Datenbanken"
description: "Tabellen gemeinsam bearbeiten, Zeilen filtern, Lese- und Schreibregeln pro Rolle festlegen, Datensätze verknüpfen und Agenten anbinden."
lang: de
meta:
  app_urls:
    - "/app/databases"
    - "/app/databases/new"
    - "/app/databases/[databaseId]"
    - "/app/databases/[databaseId]/edit"
    - "/app/databases/[databaseId]/info"
  required_role: "Ab Benutzer:in lesen, ab Bearbeiter:in freigegebene Zeilen ändern, ab Arbeitsplatzadministrator:in Datenbanken, Zugriffsregeln und Struktur verwalten."
  role_scope: "Arbeitsplatz der Datenbank"
  prerequisites: "Zugriff auf den Arbeitsplatz und eine Verbindung zum Webserver und zum Realtime-Dienst."
  status: "verfügbar"
  last_verified: "2026-12-24"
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
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/useCellLease.ts"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/tableDisplay.ts"
    - "apps/web/app/(main)/agent/_components/AgentEditorRoleDatabaseMounts.tsx"
    - "apps/web/app/_models/getDatabaseContext.ts"
    - "apps/web/lib/groupSortView/hook.ts"
    - "packages/database/src/config/viewPreferences.ts"
    - "packages/database/src/database/_schema.ts"
    - "packages/database/src/database/_validation.ts"
    - "packages/database/src/database/getDatabase.ts"
    - "packages/database/src/database/addTable.ts"
    - "packages/database/src/database/setTableRowAccess.ts"
    - "packages/database/src/database/getDatabaseRowPage.ts"
    - "packages/database/src/database/rowFilters.ts"
    - "packages/database/src/database/_history.ts"
    - "packages/database/src/database/changeDatabaseRow.ts"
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

Unter **Apps → Datenbanken** findest du die Tabellen deiner Arbeitsplätze. In einem Filmtagebuch kannst du etwa jeden Film einmal anlegen und mehrere Kritiken und Kinobesuche mit ihm verknüpfen.

Suche nach Name oder Beschreibung. Unter **Optionen** wechselst du zwischen **Karten** und **Tabelle**, sortierst nach Namen oder gruppierst nach Favoriten, Anfangsbuchstaben oder Arbeitsplatz. Das Sternsymbol nimmt eine Datenbank in deine [Favoriten](../me/index.md#favoriten-und-ansichten) auf. Über das Infosymbol siehst du den Arbeitsplatz und deine Rechte.

## Wer darf was?

| Rolle im Arbeitsplatz        | Rechte                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| Benutzer:in                  | Freigegebene Zeilen und Anhänge lesen, Zeilen filtern, eigene Ansichten speichern.         |
| Bearbeiter:in                | Je nach Tabellenregeln Zeilen lesen, anlegen, ändern und löschen sowie Dateien anhängen.   |
| Arbeitsplatzadministrator:in | Datenbanken, Tabellen und Spalten verwalten, Zugriff festlegen und alle Zeilen bearbeiten. |
| Globale:r Administrator:in   | Dieselben Verwaltungsrechte in allen Arbeitsplätzen.                                       |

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

**Beispiel für ein Filmtagebuch.** Benutzer:innen sollen veröffentlichte Kritiken lesen. Bearbeiter:innen sehen zusätzlich ihre eigenen Entwürfe. Nur eigene Entwürfe dürfen sie ändern. Lege dafür eine Kontrollkästchenspalte **Veröffentlicht** an und setze folgende Regeln.

| Regel                        | Filter                                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| Benutzer:innen · Lesen       | Veröffentlicht ist gleich Ja                                                                        |
| Bearbeiter:innen · Lesen     | Veröffentlicht ist gleich Ja ODER Eigentümer:in ist aktuelles Konto                                 |
| Bearbeiter:innen · Schreiben | Eigentümer:in ist aktuelles Konto UND (Veröffentlicht ist gleich Nein ODER Veröffentlicht ist leer) |

Beim Anlegen müssen die neuen Werte sowohl die Lese- als auch die Schreibregel erfüllen. Im Beispiel lässt du **Veröffentlicht** beim Anlegen eines Entwurfs frei. Die Klammer sorgt dafür, dass auch für ein leeres Feld die Eigentümerschaft geprüft wird. Beim Ändern müssen **vorher und nachher** beide Regeln erfüllt sein. Deshalb kann nur die Administration eine Kritik veröffentlichen. Beim Löschen zählt der bisherige Zustand.

**Nur die Administration sieht die Bedingungen und Vergleichswerte.** Andere Konten sehen, welche Einschränkungen gelten. Als Bearbeiter:in siehst du die verfügbaren Aktionen pro Zeile. Ob die neuen Werte zulässig sind, prüft der Server beim Speichern. Die Zugriffsregeln gelten auch für Agenten, MCP und HTML-Seiten. Persönliche Filter schränken lediglich die eigene Ansicht ein.

### Wem gehört eine Zeile?

Berücksichtigt eine Regel die Eigentümerschaft, siehst du direkt nach **#** die schreibgeschützte Spalte **Eigentümer:in**. schorn.ai ordnet jede neue Zeile automatisch dem Konto zu, das sie anlegt. Das gilt auch bei geteilten Tabellen und bei der Arbeit mit einem Agenten, dem HTML-SDK oder MCP. Eine spätere Bearbeitung durch eine andere Person ändert diese Zuordnung nicht.

![Adminansicht einer eingeschränkten Tabelle mit der Spalte „Eigentümer:in“ und einer nicht zugeordneten Zeile](../assets/datenbank-zeilenzugriff.png)

Bei älteren Zeilen zählt der erste Eintrag im Änderungsverlauf. Belegt er das ursprüngliche Anlegen, übernimmt schorn.ai das damalige Konto. Fehlt der Nachweis oder beginnt der Verlauf mit einer Bearbeitung oder Wiederherstellung, steht in der Spalte **Nicht zugeordnet**. Bei **Nur eigene Zeilen** bleiben solche Zeilen unsichtbar. Andere Regeln können sie freigeben. **Name unbekannt** bedeutet dagegen, dass die Zuordnung besteht, aber der Name fehlt.

In einem Zugriffsfilter vergleichst du **Eigentümer:in** oder eine Textspalte über **ist aktuelles Konto** oder **ist nicht aktuelles Konto** mit dem angemeldeten Konto. Bei einer Textspalte zählt die Konto-ID. Leere Werte und fehlende Zuordnungen erfüllen keinen der beiden Vergleiche. Verwende **Eigentümer:in**, wenn die Zuordnung vor Änderungen durch Bearbeiter:innen geschützt sein muss.

Der Zeilenzugriff gilt auch für Anhänge und Sperren. Du kannst nur sichtbare Datensätze als Ziel einer Verknüpfung auswählen. Wenn du eine verknüpfte Zeile nicht mehr sehen darfst, erhältst du über die Verknüpfung weder ihren Inhalt noch ihre ID. Das gilt auch im Änderungsverlauf. Bereits gelesene Daten, heruntergeladene Dateien und frühere Chatnachrichten bleiben nach einer Einschränkung erhalten.

## Datenbank einrichten

1. Wähle **Neue Datenbank** und öffne **Einstellungen**. Gib einen Namen ein und prüfe den Arbeitsplatz. **Nach dem Anlegen bleibt der Arbeitsplatz fest.**
2. Ergänze bei Bedarf Beschreibung, Farbe und Symbol. Über **Weitere Icons** findest du auch Symbole außerhalb der Vorauswahl. Prüfe unter **Übersicht** die Vorschau und wähle **Datenbank anlegen**.
3. Lege die erste Tabelle an. Über das **Plus neben den Tabellenreitern** erstellst du weitere Tabellen.
4. Über das **Plus rechts in der Kopfzeile** öffnest du **Neue Spalte**. Wähle einen eindeutigen Namen und einen Spaltentyp. Eine kurze Beschreibung hilft beim Ausfüllen.
5. Wähle **Neue Zeile** unter der Tabelle. Fülle im Dialog mindestens ein Feld aus oder übernimm einen Standardwert. Mit **Erstellen** speicherst du alle Angaben zusammen. **Abbrechen** verwirft den Entwurf und löst keine Automation aus.
6. Klicke zum nachträglichen Bearbeiten in eine Zelle, ändere den Wert und wähle **Speichern**.

![Filmtagebuch mit Tabellenreitern, Filmtiteln, Genres und einer gesperrten Zeile](../assets/datenbank-tabelle.png)

Wird eine Spalte in einem Zugriffsfilter verwendet, passe die Regel an, bevor du diese Spalte löschst oder eine dort verwendete Auswahloption entfernst. Ungültige Zugriffsregeln verhindern das Speichern.

Um die Einstellungen einer Spalte zu ändern, klicke auf die Spaltenüberschrift und wähle **Spalte bearbeiten** unter der Trennlinie. Diesen Eintrag siehst du nur mit Administrationsrechten. Vorhandene Werte müssen weiterhin zu den Regeln passen. Sind bereits Werte gespeichert, bleiben Spaltentyp, Zieltabelle und bei einer Auswahl der Wechsel zwischen Einzel- und Mehrfachauswahl gesperrt.

Hat jemand die Spalte inzwischen geändert, bricht die App das Speichern oder Löschen ab. Öffne die Spalte erneut und prüfe die aktuellen Einstellungen.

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

Die Markdown-Vorschau in Tabellenzellen zeigt bei Bildern den Alternativtext. Sie ruft keine externen Bilder ab.

Für Zahl, Währung und Prozent kannst du **Standardwert**, **Minimum** und **Maximum** unabhängig festlegen. Der Standardwert gilt für neue Zeilen. Eine geleerte Zelle bleibt leer.

Um Jahreszahlen wie **2025** ohne Trennzeichen anzuzeigen, öffne **Jahr → Spalte bearbeiten**, schalte **Tausendertrennzeichen anzeigen** aus und wähle **Speichern**. Diese Einstellung gilt für die ganze Spalte und ist für Zahl, Währung und Prozent verfügbar. Sie ändert weder die Werte noch die Sortierung.

Die Vorschau verwendet die eingestellte Sprache. Mit einer festen Anzahl an Nachkommastellen rundet sie kaufmännisch. **Anzeigeeinheit** kürzt auf Tausend (k), Million (M) oder Milliarde (G). Bei zwei Nachkommastellen und Tausend erscheint 12 345 auf Deutsch als 12,35k. Der gespeicherte Wert bleibt vollständig erhalten.

Nach dem Speichern der Zelle können alle mit Lesezugriff auf die Zeile den Anhang über seinen Dateinamen öffnen. Ungespeicherte Uploads verfallen nach einer Stunde.

## Datum und Uhrzeit gemeinsam bearbeiten

Für einen Kinobesuch weißt du vielleicht schon den Tag, aber noch keine Uhrzeit. Mit einer verknüpften Datumsspalte kannst du beides in derselben Zelle eintragen und die Uhrzeit später ergänzen.

1. Lege als Arbeitsplatzadministrator:in eine Spalte vom Typ **Datum** an oder öffne **Spalte bearbeiten** bei einer vorhandenen Datumsspalte.
2. Wähle unter **Uhrzeit verknüpfen** eine freie Uhrzeitspalte derselben Tabelle oder **Neue Uhrzeitspalte anlegen**. Den vorgeschlagenen Namen kannst du ändern. Wähle **Speichern**.
3. Öffne als Bearbeiter:in die gemeinsame Zelle. Wähle das Datum und bei Bedarf **Uhrzeit hinzufügen**. Mit **Speichern** übernimmst du beide Werte zusammen.

![Vorstellungen mit Beginn am selben Tag, einmal ohne Uhrzeit und einmal um 19:30 Uhr, sowie einer Vorstellung um Mitternacht](../assets/datenbank-beginn.png)

Ohne Uhrzeit gilt ein Datum als ganztägig. **00:00** bedeutet Mitternacht. Das Kreuz im Zeitfeld entfernt nur die Uhrzeit. Löschst du nur das Datum, bleibt die Uhrzeit erhalten. Die Sortierung der gemeinsamen Zelle berücksichtigt zuerst den Tag und dann die Uhrzeit. Beim Gruppieren bleiben alle Einträge eines Tages zusammen.

Die Verknüpfung gilt für die ganze Tabelle. Jede Uhrzeitspalte kann zu einer Datumsspalte gehören. Mit **Keine Uhrzeit** in den Einstellungen der Datumsspalte löst du die Verknüpfung und behältst beide Spalten mit ihren Werten. Löschst du eine der beiden Spalten, bleibt die andere samt ihren Werten erhalten.

## Zeilen filtern

Im Filmtagebuch möchtest du Dramen oder Abenteuerfilme mit mindestens vier Sternen sehen. Die Mindestbewertung soll für beide Genres gelten. Dazu genügt Lesezugriff auf die Tabelle.

1. Öffne **Filter** über der Tabelle. Alternativ klickst du auf die Spaltenüberschrift **Bewertung** und wählst **Nach dieser Spalte filtern**.
2. Wähle für Bedingung **1** die Spalte **Bewertung**, den Vergleich **größer oder gleich** und den Wert **4**.
3. Klicke auf **Bedingung hinzufügen**. Lass vor Bedingung **2** das voreingestellte **UND** stehen und wähle **Genre enthält Drama**.
4. Füge Bedingung **3** hinzu. Wähle davor **ODER** und stelle **Genre enthält Abenteuer** ein.
5. Öffne **Klammern**. Wähle unter **Von Bedingung** die **2** und unter **Bis Bedingung** die **3**. Klicke auf **Einklammern**.
6. Prüfe die Vorschau `1 UND (2 ODER 3)` und klicke auf **Übernehmen**. Über der Tabelle siehst du, wie viele Zeilen passen. Jeder Film zählt einmal, auch wenn er in mehreren Gruppen erscheint.

![Filter für mindestens vier Sterne und eines der beiden Genres Drama oder Abenteuer. Die beiden Genrebedingungen stehen in Klammern.](../assets/datenbank-filter.png)

**UND hat Vorrang vor ODER.** Ohne die Klammern im Beispiel würden auch Abenteuerfilme mit weniger als vier Sternen erscheinen. Bei vier Bedingungen kannst du so festlegen, welche davon immer gelten müssen.

- `x UND y ODER z UND a` entspricht `(x UND y) ODER (z UND a)`. Mindestens eines der beiden Paare muss zutreffen.
- `x UND (y ODER z) UND a` verlangt immer `x` und `a`. Zusätzlich muss mindestens eine der Bedingungen `y` oder `z` zutreffen.

Du kannst bis zu 20 Bedingungen kombinieren, auch mehrere für dieselbe Spalte. Klammerbereiche dürfen ineinander liegen, sich aber nicht überkreuzen. Unter **Klammern** entfernst du über das Kreuz beim jeweiligen Bereich beide Klammern. Die Bedingungen bleiben erhalten.

Die Tabelle filtert vor dem Sortieren und Gruppieren und berücksichtigt nur Zeilen, die du lesen darfst.

Bei Text und Dateinamen spielt die Groß- und Kleinschreibung keine Rolle. Der Suchtext darf bis zu 500 Zeichen lang sein. Bei Zahlen zählt der vollständige gespeicherte Wert. Leere Zellen findest du nur mit der Bedingung **ist leer**. Die Zahl **0** und die Antwort **Nein** sind eigene Werte.

Du kannst auch nach ausgeblendeten Spalten filtern. Datum und Uhrzeit wählst du getrennt aus, selbst wenn beide in einer Zelle stehen. Die Ansicht überspringt Bedingungen, die nach einer Änderung der Tabelle nicht mehr zur Spalte passen oder deren Spalte gelöscht wurde.

Um wieder alle Zeilen zu sehen, wähle **Filter → Alle entfernen → Übernehmen**. Mit dem Kreuz kannst du auch einzelne Bedingungen entfernen. **Abbrechen** behält die bisherigen Filter bei.

## Tabellenansicht anpassen

Klicke auf eine **Spaltenüberschrift**. Wähle unter **Sortieren** die Richtung **Aufsteigend** oder **Absteigend**. Mit **Sortierung aufheben** stellst du die Reihenfolge der Erstellung wieder her.

Wähle **Gruppieren** etwa in der Spalte **Genre**. Ein Film mit zwei ausgewählten Genres erscheint in beiden Gruppen. Beide Einträge zeigen dieselbe Zeile. Über dieselbe Überschrift kannst du die **Gruppierung aufheben**. Für Zahlen, Währungen, Prozentwerte, Dauer, Uhrzeit, Markdown und Anhänge steht die Gruppierung nicht zur Verfügung.

Unter **Ansicht** über der Tabelle blendest du Spalten mit den Schaltern ein oder aus. Ziehe eine Spalte am Griff links an die gewünschte Stelle. Mit **Standard** zeigst du alle Spalten in ihrer ursprünglichen Reihenfolge an. Wähle **Übernehmen**, um die Tabelle mit dieser Auswahl anzusehen. Die Daten und Zugriffsrechte bleiben unverändert. Auch nach dem Ausblenden einer Spalte bleibt ihre Sortierung oder Gruppierung aktiv.

Um eine verknüpfte Uhrzeit nur in deiner Ansicht als eigene Spalte zu sehen, aktiviere unter **Ansicht** bei der Datumsspalte den Schalter **„Uhrzeit“ getrennt anzeigen**. Der Schalter zeigt den Namen der verknüpften Spalte. Wähle **Übernehmen**. Beide Spalten öffnen denselben Dialog. Ein Klick in die Uhrzeitspalte setzt den Fokus direkt ins Zeitfeld.

Mit **Ansicht speichern** speicherst du Filter, Sortierung, Gruppierung, Sichtbarkeit, Spaltenreihenfolge und die Darstellung verknüpfter Spalten für dein Konto und den aktuellen Tabellenreiter. **Zurücksetzen** verwirft ungespeicherte Änderungen an der Ansicht. Neue Spalten erscheinen in gespeicherten Ansichten rechts und sind zunächst sichtbar. Verknüpfte Uhrzeiten erscheinen standardmäßig beim Datum.

## Gemeinsam arbeiten

Die App lädt Änderungen automatisch nach. Der Realtime-Dienst schickt deiner offenen Ansicht nur dann eine Aktualisierung, wenn sich der für dein Konto sichtbare Stand oder dein Zugriff geändert hat. Die Nachricht enthält keine Zeileninhalte. Änderungen und Sperren an verborgenen Zeilen lösen keine Meldung aus.

Wenn du den Browser-Tab wechselst oder die Verbindung abbricht, blendet die App die Tabelle aus. Nach deiner Rückkehr prüft sie den Zugriff erneut und lädt verpasste Änderungen nach. Erst dann zeigt sie die Tabelle und deine Eingaben wieder an.

Kann die App die Tabelle nach zehn Sekunden noch nicht anzeigen, wähle **Erneut versuchen**. So stellst du die Verbindung wieder her, ohne den Tab neu zu laden.

Offene Entwürfe gehen verloren, wenn du den Tab schließt, die Seite neu lädst, das Konto wechselst oder Zugriffsrechte verlierst. Auch wenn jemand in derselben Datenbank eine Tabelle anlegt, entfernt oder ihre Zugriffsregeln ändert, können Entwürfe in anderen Tabellen verloren gehen.

Sobald du eine Zelle zum Bearbeiten öffnest, sperrt die App die ganze Zeile. Schloss und Profilbild zeigen anderen, wer sie gerade bearbeitet. Andere Zeilen bleiben frei. **Speichern** oder **Abbrechen** gibt die Zeile wieder frei. Der aktive Editor erneuert die Sperre alle 20 Sekunden. In einem pausierten Tab oder bei einem Verbindungsabbruch läuft sie 60 Sekunden nach der letzten Erneuerung aus.

Beim Fortsetzen prüft die App die Sperre und fordert bei Bedarf eine neue an. Bis dahin bleibt **Speichern** gesperrt. Bearbeitet gerade jemand anderes die Zeile, behältst du deinen Entwurf und kannst später **Erneut versuchen** wählen. Hat sich der Wert der Zelle oder die zugehörige Uhrzeit geändert, zeigt die App den aktuellen Wert an. Zum Überschreiben musst du **Aktuellen Wert mit meinem Entwurf überschreiben** bestätigen und anschließend **Speichern** wählen. Mit **Abbrechen** behältst du den gespeicherten Wert.

Hat sich eine Spalte während der Eingabe geändert oder wurde sie entfernt, kann die App das Speichern einer Zelle oder das Anlegen einer Zeile blockieren. Kopiere deine Eingaben, bevor du den Dialog schließt. Öffne die Zelle oder das Formular für die neue Zeile erneut und prüfe, welche Eingaben noch zu den aktuellen Spalten passen.

Über das Kreuz am Zeilenende entfernst du den Datensatz. Löse zuerst Verknüpfungen, die aus anderen Zeilen auf ihn zeigen. Verweist ein Zugriffsfilter auf die Zeile, muss die Administration zuerst den Filter anpassen. **Spalte löschen** entfernt auch alle Werte dieser Spalte. Warte bei gesperrten Zeilen, bis die Bearbeitung beendet ist.

## Eine Änderung rückgängig machen

Ein Agent hat die Bewertung eines Films geändert und du hast danach den Titel korrigiert. Wenn du die Bewertung zurücknimmst, bleibt deine Korrektur am Titel erhalten.

1. Öffne den gewünschten Tabellenreiter. Wähle oben rechts das Uhrsymbol **Änderungsverlauf**. Dafür brauchst du mindestens die Rolle **Bearbeiter:in**. Als Bearbeiter:in siehst du bei **Alle Zeilen** den gesamten Zeilenverlauf, bei **Nur eigene Zeilen** nur den deiner eigenen Zeilen. Bei **Nach Filter** oder **Keine Zeilen** bleibt der Zeilenverlauf der Administration vorbehalten, weil frühere Werte außerhalb deiner Leserechte liegen können. Für die Rücknahme brauchst du außerdem Schreibrechte.
2. Suche die Änderung anhand von Zeitpunkt, Person und früheren Werten. Bei Änderungen durch einen schorn.ai-Agenten steht neben der Person auch der Agent. Unter **Ältere Änderungen** blätterst du zurück.
3. Wähle beim passenden Eintrag **Rückgängig**, prüfe die Änderungen und bestätige. Hat ein Vorgang mehrere Zellen geändert, werden sie gemeinsam zurückgesetzt. Die Rücknahme erscheint als neuer Eintrag.

![Verlauf der Tabelle Film mit früheren und neuen Werten, Bearbeiter:innen und dem Agenten Kinoassistent](../assets/datenbank-verlauf.png)

Wurde eine betroffene Zelle später erneut geändert, schützt die App diese Eingabe. Das gilt auch, wenn jemand inzwischen wieder denselben Wert eingetragen hat. Du kannst im Verlauf zuerst die neuere Änderung zurücknehmen und danach die ältere. Spätere Änderungen an anderen Zellen bleiben erhalten.

Du kannst auch hinzugefügte oder gelöschte Zeilen zurücknehmen. Für Änderungen an Spalten brauchst du Administrationsrechte im Arbeitsplatz. Dabei vergleicht die App alle Einstellungen der betroffenen Spalten. Gesperrte Zeilen, fehlende Verknüpfungen oder Werte, die nicht mehr zur Spalte passen, können eine Rücknahme verhindern.

Der Verlauf erfasst Änderungen an Zeilen und Spalten ab Einführung der Funktion. Gespeicherte Anhänge bleiben für die Wiederherstellung erhalten. **Datenbank bearbeiten → Datenbank löschen** entfernt die gesamte Datenbank samt Tabellen und Verlauf endgültig. Verbundene Agenten verlieren den Zugriff.

## Eine Tabelle im HTML-Dashboard nutzen

Mit dem [schorn.ai SDK](documents/sdk.md) kann eine HTML-Seite in einer Dokumentenablage Tabellenzeilen lesen und Live-Änderungen abonnieren. Verwende die IDs aus dem Tabellenlink `/app/databases/{databaseId}?table={tableId}` in `schornai-manifest.json`. Das Manifest legt für jede Tabelle fest, ob die Seite nur lesen, vor jeder Änderung nachfragen oder nach einmaliger Freigabe automatisch schreiben darf.

Die App prüft bei jedem Aufruf die Rechte der Person, die das Dashboard geöffnet hat. Änderungen benötigen Schreibrechte für die Tabelle, beachten Zeilensperren und können [Automationen](automation.md#zeilenereignisse) auslösen. Eine ausgeblendete Spalte bleibt über die freigegebene Tabelle lesbar.

Gespeicherte Änderungen sehen alle, die auf die jeweilige Zeile zugreifen dürfen. Im [SDK-Protokoll der offenen Vorschau](documents/sdk.md#eine-tabellenänderung-prüfen) kannst du bei `table.update` die bisherigen und neuen Werte vergleichen. Der [Änderungsverlauf](#eine-änderung-rückgängig-machen) bleibt auch nach dem Schließen des Dashboards verfügbar.

## Einen Agenten verbinden

Wähle im [Rolleneditor](../agent/edit/rollen.md#datenbank-anbinden) **Werkzeuge → Datenbank anbinden**. Gib entweder **Alle aktuellen und künftigen Tabellen** oder einzelne Tabellen frei. Pro Tabelle ist nur eine Regel zulässig. Wähle **Nur lesen**, **Vor Änderungen nachfragen** oder **Lesen und schreiben**. Die letzte Einstellung erlaubt auch das Löschen von Zeilen ohne Rückfrage. Die Rechte der Person im Chat gelten bei jedem Aufruf.

![Agentenrolle mit Lesezugriff auf Filme und Rückfrage vor Änderungen an Kritiken](../assets/datenbank-agent.png)

Beschreibe im Prompt, wie der Agent bestehende Datensätze finden und verknüpfen soll. Für ein Filmtagebuch kann er zuerst nach Titel und Erscheinungsjahr suchen, einen fehlenden Film anlegen und dessen Zeilen-ID in Kritik und Check-in übernehmen. Bitte ihn, fehlende Angaben offen zu lassen.

Solange eine Verbindung besteht, ersetzt sie für diese Rolle die allgemeinen Datenbankwerkzeuge des Plattformzugriffs. Das Senden einzelner Nachrichten oder ganzer Stapel und das Fortsetzen fehlgeschlagener Chats über den Plattformzugriff erfordern dann eine Bestätigung, weil der Zielagent andere Rechte haben kann. Nach Entfernen der letzten Verbindung kann wieder ein umfassenderer Plattformzugriff gelten.

## Eine Automation mit einer Zeile starten

Unter [Apps → Automationen → Auslöser → Datenbank](automation.md#zeilenereignisse) wählst du die Tabelle und bestimmst, ob neue, geänderte oder gelöschte Zeilen einen Chat starten. Deine Automation reagiert nur auf Zeilen, die du lesen darfst. Bei **Nur eigene Zeilen** gilt für Löschungen die bisherige Zuordnung. Bei **Nach Filter** muss die Zeile noch vorhanden sein und den Lesefilter erfüllen. Eine Löschung löst dann keinen Chat aus. Die Nachricht enthält die IDs des betroffenen Datensatzes und der Änderung. Damit der Agent die aktuellen Werte lesen kann, verbinde ihn mit der Tabelle. Auch Änderungen durch Agenten zählen. Damit keine Schleifen entstehen, lösen Änderungen in einem durch ein Zeilenereignis gestarteten Chat keine weiteren Zeilenautomationen aus. XRAG-Importe lösen ebenfalls keine Zeilenautomationen aus.

## Datenbank als XRAG übertragen

Als Arbeitsplatzadministrator:in kannst du über das Infosymbol **XRAG exportieren** wählen. Das Archiv enthält die gesamte Datenbank mit allen aktuellen Tabellen, Zeilen, Verknüpfungen und gespeicherten Anhängen. Der Änderungsverlauf, laufende Zeilensperren und persönliche Ansichten bleiben am bisherigen Arbeitsplatz. Die globale ID findest du unter **Datenbank bearbeiten → Einstellungen**.

Wähle **Zu XRAG-Paket hinzufügen**, um auch verbundene Agenten auszuwählen. Eine eigene Automation kannst du über ihre Infoansicht ergänzen. Beim [Import in einen gemeinsamen Arbeitsplatz](../settings/xrag.md#datenbanken-mit-agenten-und-automationen-übertragen) bleiben die Verbindungen und die Tabellenfreigaben erhalten. Importierst du einen Agenten oder eine Automation separat, müssen die zugehörige Datenbank und die ausgewählten Tabellen bereits am Ziel vorhanden sein.

**Das Archiv enthält auch private Zeilen.** Der [XRAG-Import](../settings/xrag.md#datenbanken-mit-agenten-und-automationen-übertragen) übernimmt alle Zugriffsregeln. Importierte Zeilen haben keine Eigentümer:innen. Bei **Nur eigene Zeilen** sind sie deshalb für die betroffene Rolle unsichtbar. Prüfe vor dem Import, welche anderen Regeln Zugriff gewähren.

Alle Tabellendaten einschließlich Struktur dürfen zusammen höchstens 64 MiB je XRAG-Paket belegen. Anhänge zählen separat zum Archivlimit.

**Wenn du das Ersetzen bestätigst, überschreibst du die gesamte Zieldatenbank. Auch ihr Änderungsverlauf geht verloren.** Sichere den aktuellen Stand vorab per Einzelexport. Bei gesperrten Zeilen musst du warten, bis die Bearbeitung abgeschlossen ist.

## Plattform-MCP und Agentenwerkzeuge

Der [Plattformzugriff](../agent/edit/plattformzugriff.md) über `/mcp` erfordert die angegebene Mindeststufe und die passende Rolle im betroffenen Arbeitsplatz. OAuth-Zustimmung oder Agentenkonfiguration können den Zugriff weiter einschränken.

| Werkzeug                                                                                                                   | Mindeststufe | Zweck und Grenzen                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform_databases_list`, `platform_database_read`                                                                        | `user`       | Zugängliche Datenbanken auflisten und Tabellen, Spalten und IDs einer Datenbank lesen.                                                                                  |
| `platform_database_rows`                                                                                                   | `user`       | Zeilen lesen, filtern, per ID auswählen oder nach Text suchen. Standardmäßig 25, höchstens 100 Zeilen pro Seite. Mit `nextOffset` fortsetzen.                           |
| `platform_database_attachment_download`                                                                                    | `user`       | Noch verknüpften Anhang in Blöcken von bis zu 48 KiB laden. Jeden Block aus Base64 dekodieren und mit `nextOffset` in Bytes fortfahren.                                 |
| `platform_database_attachment_upload`                                                                                      | `editor`     | Bis 1 MiB pro Datei hochladen. Die zurückgegebenen Dateiangaben anschließend mit einem Zeilenwerkzeug speichern.                                                        |
| `platform_database_row_add`, `platform_database_row_update`, `platform_database_row_delete`                                | `editor`     | Eine Zeile anlegen, angegebene Zellen ändern oder die Zeile löschen. Sperren und Verknüpfungen gelten auch hier.                                                        |
| `platform_database_changes`                                                                                                | `editor`     | Verlauf einer Tabelle mit früheren Werten, Person und ggf. Agent lesen. Standardmäßig 50, höchstens 100 Einträge pro Aufruf. Mit `offset` weiterblättern.               |
| `platform_database_row_undo`                                                                                               | `editor`     | Einen Zeilenvorgang über die `changeId` aus dem Verlauf zurücknehmen. Spätere Änderungen an anderen Zellen bleiben erhalten.                                            |
| `platform_database_column_undo`                                                                                            | `workspace`  | Einen Spaltenvorgang über die `changeId` zurücknehmen. Die wiederhergestellte Struktur muss zu den vorhandenen Daten passen.                                            |
| `platform_database_save`, `platform_database_delete`                                                                       | `workspace`  | Datenbank anlegen, Einstellungen ändern oder die Datenbank samt Inhalt löschen. Der Arbeitsplatz bleibt fest.                                                           |
| `platform_database_table_add`                                                                                              | `workspace`  | Leere Tabelle anlegen. Ohne Einschränkungen gelten alle Zeilen als freigegeben.                                                                                         |
| `platform_database_table_row_access`                                                                                       | `workspace`  | Leseregeln beider Rollen und die Schreibregel für Bearbeiter:innen setzen.                                                                                              |
| `platform_database_column_save`, `platform_database_column_delete`                                                         | `workspace`  | Spalten anlegen, kompatible Änderungen speichern oder die Spalte samt Werten löschen.                                                                                   |
| `platform_chat_send`, `platform_chat_voice_send`, `platform_chat_submit_batch`, `platform_chat_retry`                      | `user`       | Text, Sprache oder einen Stapel an einen zugänglichen Agenten senden oder einen eigenen Chat erneut starten. Rollen mit Datenbankverbindung brauchen deine Bestätigung. |
| `platform_agent_get`                                                                                                       | `user`       | Konfiguration eines zugänglichen Agenten einsehen.                                                                                                                      |
| `platform_agent_create`, `platform_agent_update`                                                                           | `workspace`  | Verbindungen unter `roles[].databaseMounts` konfigurieren. Erfordert Administrationsrechte im Agenten-Arbeitsplatz und Zugriff auf die ausgewählten Tabellen.           |
| `platform_favorites_get`, `platform_favorites_update`, `platform_view_preferences_get`, `platform_view_preferences_update` | `user`       | Eigene Favoriten und Ansichten lesen oder speichern. Dadurch entstehen keine zusätzlichen Rechte.                                                                       |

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

Für das [Filmtagebuch](#zeilen-filtern) übergibst du die folgenden `filters` zusammen mit `databaseId` und `tableId`. Ersetze die Platzhalter durch die Spalten-IDs. Bei der Mehrfachauswahl prüft `equals`, ob die angegebene Option ausgewählt ist.

```json
{
  "filters": [
    { "columnId": "<Bewertung>", "operator": "gte", "value": 4 },
    {
      "open": 1,
      "columnId": "<Genre>",
      "operator": "equals",
      "value": "Drama"
    },
    {
      "join": "or",
      "columnId": "<Genre>",
      "operator": "equals",
      "value": "Abenteuer",
      "close": 1
    }
  ]
}
```

Die Liste enthält bis zu 20 Bedingungen. Lass `join` bei der ersten Bedingung weg. Ab der zweiten wählst du mit `join` die Verknüpfung zur vorherigen Bedingung. Ohne Angabe gilt `"and"`. Für eine Alternative setzt du `"or"`. UND hat Vorrang vor ODER.

`open` zählt die öffnenden Klammern nach der Verknüpfung und vor der Bedingung, `close` die schließenden Klammern danach. Gib jeweils eine positive ganze Zahl an oder lass das Feld weg. Die Klammern müssen paarweise zusammenpassen. Du kannst bis zu 20 Ebenen verschachteln.

- `isEmpty` und `isNotEmpty` brauchen kein `value`. Nur `isEmpty` trifft auf leere Zellen zu.
- `equals` und `notEquals` gelten für alle Spaltentypen. Verwende bei einer Auswahl eine einzelne Option, bei einer Verknüpfung die Zielzeilen-ID und bei einem Kontrollkästchen `true` oder `false`.
- `contains` und `notContains` suchen nach einem Teil des Textes oder Dateinamens.
- `gt`, `gte`, `lt` und `lte` vergleichen mit `>`, `≥`, `<` und `≤`. Übergib Zahlen, Geldbeträge, Prozentwerte, Sterne und Dauer in Sekunden als Zahl, Datumswerte als `YYYY-MM-DD` und Uhrzeiten als `HH:mm` oder `HH:mm:ss`.

Lies vor dem Ändern oder Löschen einer Spalte mit `platform_database_read` die vollständige Spaltendefinition. Übergib diese unverändert als `expectedColumn` an `platform_database_column_save` oder `platform_database_column_delete`. Sende Änderungen separat in `column`. Bei einem Konflikt lies den aktuellen Stand erneut und prüfe die Unterschiede. Beim Anlegen einer Spalte lässt du `expectedColumn` und `column.id` weg.

Bei `platform_database_column_save` blendet `column.useGrouping: false` die Tausendertrennzeichen für Zahl, Währung und Prozent aus. Ohne diese Angabe gilt die sprachübliche Formatierung.

Für eine Datumsspalte verknüpft `platform_database_column_save` über `column.timeColumnId` eine freie Uhrzeitspalte derselben Tabelle. Alternativ legt `newTimeColumnName` auf der obersten Ebene die Uhrzeitspalte im selben Vorgang an. Lass beim Speichern der Datumsspalte beide Angaben weg, um die Verknüpfung zu lösen. Die Zeilenwerkzeuge lesen und schreiben weiterhin zwei Werte unter eigenen Spalten-IDs. Übergib Änderungen an beiden Werten in einem Aufruf, etwa `2027-01-15` für das Datum und `19:30` für die Uhrzeit. Mit `null` leerst du die jeweilige Zelle.

Für Links liefern `platform_databases_list` und `platform_database_read` das Feld `appUrl`. Jede Tabelle hat einen eigenen Link mit `?table={tableId}`. Auch `platform_database_rows` und die Zeilenwerkzeuge zum Anlegen, Ändern und Löschen verlinken die Tabelle. Übernimm diesen Pfad unverändert. Eine einzelne Zeile hat keine eigene Seite.

Nur für `platform_view_preferences_get` und `platform_view_preferences_update` verwendest du `/app/databases/{databaseId}/{tableId}` als internen Schlüssel der Tabellenansicht. Das Feld `columns` enthält je Spalte `id` und `hidden` in der gewünschten Reihenfolge. Mit `separateTime: true` am Eintrag der Datumsspalte erscheint die verknüpfte Uhrzeit separat. Andernfalls gilt die Sichtbarkeit der Datumsspalte für beide Werte. Fehlende eigenständige Spalten erscheinen rechts und sichtbar. Mit `columns: []` stellst du die ursprüngliche Spaltenansicht wieder her.

Unter `preferences.filters` speicherst du dieselben Bedingungen für deine Tabellenansicht. Mit `filters: []` entfernst du sie. Nicht angegebene Einstellungen bleiben erhalten. Gespeicherte Filter wirken nur in deiner Ansicht. Werkzeuge und HTML-Dashboards lesen die für das Konto freigegebenen Zeilen unabhängig davon.

In einer verbundenen Agentenrolle lesen `database-list` und `database-read` ab **Benutzer:in** die freigegebene Struktur und Zeilen. Ab **Bearbeiter:in** können `database-add-row`, `database-update-row` und `database-delete-row` je nach Regel Zeilen anlegen, ändern oder löschen. Bei **Vor Änderungen nachfragen** ist pro Schreibvorgang eine [Freigabe](../agent/chat/freigaben.md#datenbankzeilen) nötig. Diese Werkzeuge übertragen keine Dateien und ändern keine Tabellenstruktur. Die Rollenverbindung gibt nur aktuelle Zeilen frei. Frühere und gelöschte Werte bleiben damit geschützt. Die Änderungen des Agenten kannst du im Verlauf der App zurücknehmen.

Die Zeilensperre und ungespeicherte Entwürfe gehören zur Bearbeitungssitzung im Browser. Werkzeuge haben keinen Zugriff auf lokale Entwürfe. Sie schreiben jeweils in einem Vorgang und können fremde Sperren weder übernehmen noch freigeben. Der Realtime-Dienst benachrichtigt nur verbundene Ansichten. [SDK-Abonnements und Freigabedialoge](documents/sdk.md#zugehörige-mcp-werkzeuge) benötigen eine geöffnete HTML-Vorschau. Externe MCP-Clients können Zeilen erneut abrufen, aber derzeit keine Änderungen abonnieren.

Mit `platform_automation_save` richtest du [Zeilenereignisse](automation.md#plattform-mcp-und-agentenwerkzeuge) ein. Dafür brauchst du die Stufe `editor`, Bearbeitungsrechte im Arbeitsplatz des Agenten und Lesezugriff auf die Tabelle. Wähle `trigger.type: "database"`, `databaseId`, `tableId` und unter `events` die passenden Werte `created`, `updated` und `deleted`. Ein schorn.ai-Agent braucht zum Speichern deine Bestätigung.

Für den [XRAG-Transfer](../settings/xrag.md#zugehörige-mcp-werkzeuge) brauchst du die Stufe `workspace` und Administrationsrechte im jeweiligen Arbeitsplatz. Verwende `kind: "database"` und die lokale Datenbank-ID.

- `platform_xrag_identity_get` und `platform_xrag_identity_set` lesen bzw. ändern die globale ID. Beim Ändern muss die bisherige ID übereinstimmen.
- `platform_xrag_export` exportiert die gesamte Datenbank. `platform_xrag_related_objects` zeigt verbundene Agenten. `platform_xrag_saved_package_add` nimmt die Auswahl und ausdrücklich ausgewählte Verbindungen in ein eigenes Paket auf. `platform_xrag_saved_package_export` startet den Export, `platform_xrag_export_download` liefert nach Abschluss einen Downloadlink. Rollen mit direkter Datenbankverbindung können keine Datenbanken einzeln exportieren, ihre globale ID verwalten oder sie zu Paketen hinzufügen. Beim Export und Download gespeicherter Pakete brauchen sie deine Bestätigung.
- `platform_xrag_preview` prüft die Auswahl. `platform_xrag_import` übernimmt sie mit bestätigten Ersetzungen in einen administrierten Arbeitsplatz. Ein neuer Arbeitsplatz oder Pakete mit Modellen erfordern `platform_xrag_import_admin` mit globalen Administrationsrechten und der Stufe `admin`. Agenten brauchen für beide Importwerkzeuge deine Bestätigung.
