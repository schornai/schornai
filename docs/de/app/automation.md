---
title: "Automationen"
description: "Neue Chats nach Zeitplan oder bei Datei- und Zeilenereignissen starten."
lang: de
meta:
  app_urls:
    [
      "/app/automation",
      "/app/automation/new",
      "/app/automation/[automationId]/info",
      "/app/automation/[automationId]/edit",
      "/app/automation/[automationId]/runs",
    ]
  required_role: "Editor:in oder höher im Arbeitsplatz des gewählten Agenten."
  role_scope: "Eigenes Konto"
  prerequisites: "Ein zugänglicher Agent mit einsatzbereitem Modell und laufendem Realtime-Dienst. Je nach Auslöser brauchst du Lesezugriff auf den Speicherort oder die Datenbanktabelle."
  status: "verfügbar"
  last_verified: "2026-12-25"
  source_files:
    - "apps/web/app/(main)/app/automation/_components/AutomationNextRun.tsx"
    - "apps/web/app/(main)/app/automation/_components/AutomationRuns.tsx"
    - "apps/web/app/(main)/app/automation/_components/AutomationRunsLive.tsx"
    - "apps/realtime/src/scheduler/runAutomation.ts"
    - "apps/web/app/(main)/app/automation/page.tsx"
    - "apps/web/app/(main)/app/automation/_components/AutomationEditor.tsx"
    - "apps/web/app/(main)/app/automation/_components/AutomationScheduleFields.tsx"
    - "apps/web/app/(main)/app/automation/_components/AutomationDatabaseFields.tsx"
    - "apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseCellEditor.tsx"
    - "apps/web/app/(main)/app/automation/_models/getAutomationPageData.ts"
    - "packages/database/src/automation/_schemas.ts"
    - "apps/web/lib/htmlSdk/tables.ts"
    - "supabase/migrations/20261220150000_automation_database_events.sql"
    - "supabase/migrations/20261221172441_database_row_ownership.sql"
    - "supabase/migrations/20261221175316_database_editor_write_protection.sql"
    - "supabase/migrations/20261224181306_database_row_access_rules.sql"
    - "supabase/migrations/20261224201708_database_private_reads.sql"
    - "supabase/migrations/20261225070715_database_row_automation_chats.sql"
    - "packages/database/src/database/rowAccess.ts"
    - "supabase/migrations/20261221172442_database_admin_access.sql"
    - "apps/web/app/(main)/app/automation/_components/AutomationEditorAppearance.tsx"
    - "apps/web/app/_models/currentUserConfigFavorites.ts"
    - "apps/web/app/(main)/app/automation/_components/AutomationListOptionsDropdown.tsx"
    - "apps/web/app/(main)/app/automation/_components/AutomationInfo.tsx"
    - "apps/web/app/_components/xrag/XRAGObjectActions.tsx"
    - "packages/realtime/src/platform/xragTools.ts"
    - "apps/web/app/_components/StoragePickerDialog.tsx"
    - "apps/web/app/_components/ResourceSlot.tsx"
    - "packages/ui/src/components/choice-cards.tsx"
    - "packages/database/src/automation/saveAutomation.ts"
    - "packages/database/src/automation/getAutomationsByIds.ts"
    - "packages/database/src/automation/runAutomationNow.ts"
    - "apps/web/app/(main)/app/automation/_components/AutomationRun.tsx"
    - "packages/realtime/src/platform/automationTools.ts"
    - "packages/realtime/src/platform/registry.ts"
    - "packages/database/src/automation/getAutomationOwner.ts"
    - "packages/database/src/automation/requireAutomationRunAccess.ts"
    - "packages/database/src/automation/validateAutomationFilePath.ts"
    - "supabase/migrations/20261115091351_automation_scheduler_hardening.sql"
---

# Automationen

Öffne **Apps → Automationen**. Über **Neue Automation** unter der Liste oder im Menü **Optionen** legst du eine Automation an. Der Editor hat die Reiter **Übersicht**, **Auslöser**, **Chat starten** und **Einstellungen**. Wähle unter **Chat starten** den Agenten und formuliere die Nachricht; den Namen findest du unter **Einstellungen**. In **Übersicht** steht der Aktiv-Schalter über der Vorschau deiner Eingaben. Die Info-Kacheln lassen sich für Details aufklappen und markieren ungespeicherte Änderungen. Mit **Erstellen** bzw. **Speichern** in der festen Reiterleiste übernimmst du die Änderungen. Jede Ausführung eröffnet einen neuen persönlichen Chat. Andere Personen können deine Automationen nicht verwalten, auch nicht mit Arbeitsplatzadministratorrechten.

In der **Übersicht** stehen Auslöser und nächster Lauf unter **Auslöser**, Agent und Nachricht unter **Chat starten**. Über Titel oder Hilfetext öffnest du den passenden Reiter. Beim Anlegen führt dich zusätzlich eine Checkliste durch die Einrichtung. Am Ende der Übersicht kannst du eine neue Automation erstellen. Bei gespeicherten Automationen findest du dort wie im Optionen-Menü **Speichern**, **Jetzt ausführen**, **Als Kopie speichern** und **Automation löschen**.

Der Agent wird über einen leeren Auswahlplatz eingesetzt. Ein Klick öffnet einen durchsuchbaren Dialog mit den vorhandenen App-Karten. Nach der Auswahl bleibt die Karte sichtbar; über **Wechseln** oder **Entfernen** kannst du die Auswahl ändern.

Unter **Chat starten → Nachricht** kannst du eine eigene Nachricht schreiben oder einen Vorschlag des gewählten Agenten übernehmen. Der Vorschlag wird in das Textfeld kopiert und lässt sich vor dem Speichern bearbeiten. Es wird der bearbeitete Text gespeichert; spätere Änderungen am Agentenvorschlag verändern die Automation nicht.

## Zeitplan

Wähle unter **Auslöser** die große Kachel **Zeitbasiert**. Darunter bestimmst du die Wiederholung über eine kompakte Schalterleiste.

Direkt beim Zeitplan, in der Übersicht, beim Überfahren des Zeitplan-Icons unten in zeitbasierten Automationskarten und in der Tabellenspalte **Nächste Ausführung** siehst du den nächsten Termin mit lokalisiertem Datum und Uhrzeit in der Zeitzone deines Geräts. Bei unveränderten Automationen ist dies der gespeicherte Termin, bei Änderungen eine Vorschau **nach dem Speichern**. Pausierte Automationen und Zeitpläne ohne weiteren Termin werden entsprechend gekennzeichnet. Bei Datei- und Datenbankauslösern steht hier **Bei Dateiereignis** oder **Bei Zeilenereignis**.

- **Stündlich:** erstmals zur nächsten vollen Stunde nach dem Speichern, danach alle gewählten X Stunden. Verspätete Verarbeitung verschiebt diesen Rhythmus nicht; verpasste Termine werden nicht einzeln nachgeholt. Bestehende Tagesintervalle werden im Editor als entsprechende Stundenanzahl angezeigt (z. B. 3 Tage als 72 Stunden).
- **Täglich:** Uhrzeit und Zeitzone wählen. Alle sieben Wochentage sind standardmäßig aktiv. Über **Jeden Tag · Wochentage anpassen** öffnest du die zunächst eingeklappte Tagesauswahl und kannst einzelne Wochentage ausschließen. Bereits gespeicherte Wochenpläne behalten ihre ausgewählten Tage.
- **Monatlich:** Tag 1–31, Uhrzeit und Zeitzone wählen. Monate ohne den gewählten Tag werden übersprungen.
- **Einmalig:** zukünftiges Datum und Uhrzeit in der Zeitzone deines Geräts.

Kalendertermine berücksichtigen die angegebene Zeitzone. Eine bei der Sommerzeitumstellung nicht existierende Uhrzeit wird übersprungen; eine doppelte Uhrzeit wird einmal ausgeführt. Nach einem längeren Stillstand werden verpasste Zeitpunkte zu einer Ausführung zusammengefasst. Die Ausführung beginnt nach Fälligkeit, sobald der Dienst Kapazität hat.

## Dateiereignisse

Wähle unter **Auslöser** die große Kachel **Dateibasiert**. Über **Ordner auswählen** bestimmst du die Ablage und den Ordner gemeinsam im bekannten Ordnerdialog. Der gewählte Bereich wird als Ablage und Pfad angezeigt; beim erneuten Öffnen startest du im gewählten Ordner. Wählst du den Stammordner, gilt die gesamte Ablage. Unterordner kannst du mit dem Schalter einschließen. Die Ordnerauswahl bietet Speicherorte an, für die du Schreibzugriff hast. Über MCP können auch lesbare Speicherorte verwendet werden. Aktiviere eines oder mehrere Ereignisse über die Schalter: **Hochgeladen**, **Verarbeitet**, **Gelöscht**, **Aktualisiert** oder **Verschoben**. Verschieben bezieht sich auf den neuen Pfad. Abhängig vom Speicherablauf kann ein Verschieben auch als Hochladen und Löschen erscheinen.

**Verarbeitet** wird beim Speichern des extrahierten Inhalts ausgelöst. Interne Hilfsdateien werden nicht als eigene Uploads angezeigt. Der Chat erhält zusätzlich zur Nachricht Ereignis und Dateipfad.

Reine Änderungen an Zugriffszeitstempeln lösen keine Automation aus. Auch beim automatischen Start werden Dateipfade auf den eingestellten Ordnerbereich und ungültige Pfadbestandteile geprüft. Ereignis und Dateipfad werden als nicht vertrauenswürdige Daten gekennzeichnet. Dateiinhalte können trotzdem fremde Anweisungen enthalten; die Werkzeuge und Freigaberegeln des Zielagenten gelten weiterhin. Wähle für überwachte, gemeinsam beschreibbare Ablagen einen Agenten mit den dafür erforderlichen Rechten und Freigaben. Schreibzugriffe des Agenten auf den überwachten Bereich können weitere echte Dateiereignisse auslösen.

Für die Datei gibt es drei Möglichkeiten:

- **Nicht mitsenden:** nur Nachricht und Ereignisinformation.
- **In den Chat kopieren:** eine eigene Kopie in den neuen Chat übernehmen.
- **Am aktuellen Speicherort verwenden:** die Datei bleibt dort; der Ordner muss beim Agenten eingebunden sein. Fehlt diese Einbindung, schlägt die Ausführung fehl.

Bei verarbeitbaren Dateien wartet ein Upload-Trigger mit Anhang auf den verfügbaren extrahierten Inhalt. Wird die Verarbeitung nicht fertig oder ist die Datei inzwischen verschwunden, kann die Ausführung fehlschlagen. Gelöschte Dateien werden unabhängig von der Anhangoption nur durch ihren Pfad beschrieben. Ein Verweis folgt dem aktuellen Inhalt, nicht einer unveränderlichen Version zum Ereigniszeitpunkt.

## Zeilenereignisse

Du möchtest beim Hinzufügen eines Films einen neuen Chat mit einer Zusammenfassung des Vorschlags starten.

![Im Reiter Auslöser sind für die Tabelle Kritiken alle drei Zeilenereignisse aktiviert.](../assets/automation-datenbank.png)

1. Wähle **Auslöser → Datenbank** und unter **Datenbank und Tabelle** die Tabelle mit den Filmvorschlägen. Du brauchst Lesezugriff auf diese Tabelle und mindestens Editor-Rechte im Arbeitsplatz des Agenten.
2. Aktiviere **Zeile erstellt**. Wenn dich auch spätere Änderungen oder Löschungen interessieren, aktiviere zusätzlich **Zeile geändert** oder **Zeile gelöscht**. Wähle mindestens ein Ereignis aus.
3. Wähle unter **Chat starten** einen Agenten mit [Zugriff auf die Tabelle](databases.md#einen-agenten-verbinden). Bitte ihn beispielsweise, den aktuellen Vorschlag anhand der Zeilen-ID zu lesen und bei einer Löschung nur Zeitpunkt und Zeilen-ID zu nennen.
4. Aktiviere die Automation in der **Übersicht** und speichere sie. Jede passende Änderung einer für dich sichtbaren Zeile startet einen eigenen persönlichen Chat.

Der [Zeilenzugriff](databases.md#den-zeilenzugriff-festlegen) gilt auch für deine Automation. Bei **Nur eigene Zeilen** kann sie beispielsweise starten, wenn eine Administratorin eine deiner Zeilen bearbeitet. Bei einer Löschung zählt bei dieser Regel die bisherige Zuordnung. Bei **Nach Filter** muss die Zeile beim Prüfen noch vorhanden sein und den Lesefilter erfüllen. Löschungen lösen damit keinen Chat aus. **Keine Zeilen** schließt alle Zeilenereignisse aus. Schreibrechte können unabhängig davon eingeschränkt sein. Ein Agent kann dann etwa eine Änderung zusammenfassen, ohne die Zeile bearbeiten zu dürfen. Vor dem Start prüft schorn.ai die Rechte des Kontos, dem die Automation gehört, erneut.

Im Dialog **Neue Zeile** kannst du zuerst alle Angaben eintragen. Erst **Erstellen** speichert sie zusammen und löst **Zeile erstellt** einmal aus. Beim Abbrechen entsteht kein Ereignis.

Der Chat erhält zusätzlich zur Nachricht die Ereignisart, den Zeitpunkt und die IDs von Datenbank, Tabelle, Zeile und Änderung. Die Automation überträgt keine Zellwerte und erteilt dem Agenten keine Rechte. Für aktuelle Werte gelten die Werkzeuge und Freigaben der jeweiligen Agentenrolle. Die Zeile kann sich bis zum Lesen schon wieder geändert haben. Nach einer Löschung kannst du den Vorgang im [Änderungsverlauf](databases.md#eine-änderung-rückgängig-machen) nachvollziehen, wenn du Zugriff auf den Zeilenverlauf hast.

Das Rückgängigmachen einer Zeilenänderung zählt als neues Ereignis. Ein unverändert gespeicherter Wert, eine Zeilensperre, Änderungen an Spalten und XRAG-Importe lösen keine Automation aus. Auch Änderungen durch Agenten, externe MCP-Clients und HTML-Seiten über das [schorn.ai SDK](documents/sdk.md) können die Automation auslösen.

Hat ein Zeilenereignis einen Chat gestartet, lösen Änderungen des Agenten in diesem Chat keine weiteren Zeilenautomationen aus. Dieser Schutz vor Schleifen bleibt auch dann bestehen, wenn du später den Agenten der Automation wechselst oder die Automation löschst.

Beim Speichern, vor jedem Start und vor der abschließenden Benachrichtigung prüft die App den Tabellenzugriff. Verlierst du den Zugriff, bleiben die betreffenden Zeilenereignisse auch im Ausführungsverlauf verborgen.

## Sofort testen

Über **Jetzt ausführen** in der Übersicht oder im **Optionen**-Menü beim Bearbeiten startest du die **gespeicherte** Automation sofort. Ungespeicherte Änderungen gehören nicht zum Test. Das funktioniert auch bei pausierten Automationen; Aktivierung und nächster geplanter Termin bleiben unverändert.

Bei Dateitriggern mit Anhang öffnet sich die Dateiauswahl. Wähle eine vorhandene Datei aus derselben Ablage innerhalb des konfigurierten Ordners; die Einstellung für Unterordner gilt auch hier. Kopie bzw. Verweis werden wie bei einem regulären Lauf verwendet. Der Test simuliert kein Löschen oder Hochladen. Ohne Anhang und bei Zeitplänen wird nur die gespeicherte Nachricht gesendet. Auch bei einer Datenbankautomation sendet **Jetzt ausführen** nur die Nachricht. Für einen Test mit echten Zeileninformationen ändere eine Zeile in der überwachten Tabelle entsprechend dem gewählten Ereignis.

Nach dem Start öffnet sich der Ausführungsverlauf. Der Eintrag kann zunächst **Wartet** anzeigen, bis der Dienst ihn verarbeitet. Sobald der Chat gestartet wurde, aktualisiert sich der Eintrag automatisch und du kannst den Chat öffnen. Ein erneuter bewusster Klick startet einen weiteren Test.

## Verwalten und Ergebnisse öffnen

Die Suche steht zentriert oberhalb der Liste. Über **Optionen** rechts im Seitenkopf wechselst du zwischen **Karten** und **Tabelle**, sortierst nach Namen und gruppierst nach Anfangsbuchstabe, Auslöser oder Status. Unter **Ansicht speichern** behältst du deine Einstellung; **Zurücksetzen** stellt deine gespeicherte Ansicht wieder her; ohne gespeicherte Einstellung gilt die Standardansicht.

Unter **Einstellungen** vergibst du einen Namen und eine eigene Beschreibung für die App-Karte. Die Beschreibung ist unabhängig von der Nachricht. Im Abschnitt **Darstellung** wählst du Farbe und Symbol aus der gemeinsamen Palette bzw. dem Symboldialog. Über **Weitere Farben** erreichst du in der [Standardpalette](../settings/theme.md#farbauswahl) die bisherigen Farbtöne.

In der Infoansicht stehen unter der Karte die Aktionen für deine gespeicherte Automation. Hier kannst du sie ausführen, als Favorit markieren, bearbeiten oder nach Bestätigung löschen. Wenn du den Arbeitsplatz ihres Agenten administrierst, findest du dort auch die beiden XRAG-Aktionen.

Über den Stern in Karte oder Tabelle fügst du eine Automation zu deinen Favoriten hinzu. Sie erscheint auch auf der Startseite und – wenn eingeschaltet – in der Seitenleiste. Unter **Meine Favoriten** kannst du sie wie andere Favoriten sortieren oder entfernen. Die Liste lässt sich nach Favoriten gruppieren. Favoriten erweitern keine Berechtigungen.

Die Karte oder der Name in der Tabelle öffnet **Info**. Dort siehst du Status, Auslöser, Agent und Nachricht. Die Bearbeiten-Symbole führen direkt zum passenden Editor-Reiter. **Ausführungen** hat einen eigenen Reiter. Alte Links mit `?edit=` oder `?runs=` werden auf die neuen Seiten weitergeleitet.

Im Editor bietet das Menü **Als Kopie speichern**: Die aktuellen Eingaben werden als neue, zunächst pausierte Automation gespeichert. Das Original und sein Ausführungsverlauf bleiben erhalten. Über das Rückgängig-Symbol im Seitenkopf verwirfst du nach Bestätigung alle ungespeicherten Änderungen. Die Erstellen-Seite führt mit einer Checkliste durch Name, Auslöser und Chat.

Unter **Bearbeiten** kannst du die Automation ändern oder über den hervorgehobenen **Aktiv**-Schalter pausieren. Speichern beginnt den Zeitplan neu und verwirft noch nicht gestartete Ausführungen der vorherigen Version. Löschen entfernt Definition und Ausführungsverlauf; bereits gestartete Chats bleiben bestehen.

**Ausführungen** zeigt die letzten 50 Einträge als Tabelle mit Start, Abschluss, Status und Chat-Aktion. Datum und Uhrzeit werden in deiner Sprache und der Zeitzone deines Geräts angezeigt. Die Suche berücksichtigt Status und angezeigte Datumswerte. Über die Tabellenoptionen kannst du nach Startzeit sortieren, nach Status gruppieren und deine Ansicht speichern. Der Abschlusszeitpunkt bezieht sich auf die Ausführung der Automation, nicht auf die fertige Chat-Antwort. **Chat gestartet** bedeutet, dass die Nachricht an die Chat-Verarbeitung übergeben wurde; es ist keine Bestätigung einer fertigen Antwort. Öffne den Chat, um Antworten oder ausstehende Werkzeugfreigaben zu sehen. Die aktuellen Rechte werden bei jedem Start erneut geprüft.

Bei einem Dienstabbruch während des Chat-Starts kann eine Ausführung als unterbrochen fehlschlagen. Sie wird nicht automatisch erneut gesendet, damit keine doppelten Chats oder Werkzeugaktionen entstehen. Bereits begonnene Starts können durch Pausieren oder Löschen nicht zurückgenommen werden.

Verliert ein laufender Start seine Ausführungsberechtigung im Scheduler oder überschreitet er zwei Minuten, wird vor weiteren Schritten abgebrochen; bereits übergebene Chats bleiben bestehen. Wartung und automatische Chat-Löschung werden unabhängig von wartenden Automations-Chats verarbeitet. Geänderte oder pausierte Automationen warten für noch nicht gestartete alte Läufe nicht weiter auf Dateiverarbeitung.

Bei Dateiauslösern sind **Dateiereignisse** und **Datei mitsenden** separat einklappbar. Die Zusammenfassungen zeigen die gewählten Ereignisse und den Versandmodus. Neue Dateiauslöser verwenden standardmäßig **In den Chat kopieren**; gespeicherte Einstellungen bleiben erhalten. Unter **Weitere Optionen** kannst du Unterordner einbeziehen. Bei täglichen und monatlichen Zeitplänen lässt sich die angezeigte **Zeitzone** aufklappen und ändern.

Fehlerhafte Eingaben werden nach einem Speicherversuch direkt am betroffenen Feld erklärt und rot markiert. Die betroffenen Reiter werden hervorgehoben; der Editor wechselt zum ersten Fehler. Hinweise zu Wochentagen, Dateiereignissen und Zeitzone bleiben auch bei eingeklappten Optionen sichtbar. Beim Korrigieren verschwinden die zugehörigen Hinweise. Schlägt das Speichern fehl, bleiben deine Eingaben erhalten und du kannst es erneut versuchen.

Die Ausführungsliste erhält Änderungen über die bestehende WebSocket-Verbindung. Neue Ausführungen und Statusänderungen werden ohne manuelles Neuladen angezeigt; nach einer Wiederverbindung wird der aktuelle Stand erneut geladen. Suche und Gruppierung bleiben dabei erhalten. **Chat gestartet** bestätigt, dass die Nachricht an den Chat übergeben wurde; es bedeutet nicht, dass die Antwort des Agenten bereits fertig ist.

## Automation als XRAG übertragen

Wenn du den Arbeitsplatz des Agenten administrierst, kannst du eine eigene gespeicherte Automation unter **Info → XRAG exportieren** einzeln herunterladen. Mit **Zu XRAG-Paket hinzufügen** kannst du den Agenten, die verwendete Dokumentenablage oder Datenbank und weitere verbundene Objekte für denselben Download auswählen. Am Ziel müssen die erforderlichen Ressourcen mitimportiert werden oder bereits unter ihrer globalen ID existieren. Für einen Zeilenauslöser muss die zugehörige Datenbank mit der ausgewählten Tabelle im selben Import enthalten oder am Ziel verfügbar sein. Dateiauslöser, die an eine einzelne Chat- oder Transkriptionssitzung gebunden sind, lassen sich nicht übertragen. [XRAG-Pakete erstellen und importieren](../settings/xrag.md#mehrere-objekte-als-ein-paket-herunterladen).

## Plattform-MCP und Agentenwerkzeuge

Alle Werkzeuge sind am gemeinsamen Endpunkt `/mcp` verfügbar. Die Automationswerkzeuge benötigen mindestens **editor**. Zusätzlich gelten Eigentümerschaft, Arbeitsplatzrechte und die Zugriffsrechte auf Dateien und Tabellen. Beim Speichern über MCP bleibt dessen Zugriffsstufe auch für spätere Chat-Ausführungen die Obergrenze.

Für schorn.ai-Agenten verlangen `platform_automation_save` und `platform_automation_run` immer deine Bestätigung, auch bei automatischen Aktionen der Stufe **Bearbeiter:in**. So kann ein Agent spätere Ausführungen unter den Werkzeugregeln eines anderen Agenten nicht unbemerkt beauftragen. Die deaktivierte Stufe **Bearbeiter:in** bleibt gesperrt. Externe MCP-Clients verwenden weiterhin ihre erteilte OAuth-Freigabe. Bei einem manuellen Lauf gilt zusätzlich die niedrigere Stufe aus gespeicherter Automation und aktuellem MCP-Aufruf; diese Grenze greift bereits beim Prüfen und Lesen von Dateianhängen.

| Werkzeug                     | Zweck und Einschränkungen                                                                                                                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform_automations_list`  | Eigene Automationen auflisten.                                                                                                                                                                      |
| `platform_automation_save`   | Anlegen oder über `id` aktualisieren. Erfordert Editor-Rechte im Arbeitsplatz des Agenten und Lesezugriff auf die gewählte Ablage oder Tabelle. Wochentage reichen von 0 (Sonntag) bis 6 (Samstag). |
| `platform_automation_delete` | Eigene Automation löschen; gestartete Chats bleiben bestehen.                                                                                                                                       |
| `platform_automation_runs`   | Die letzten 50 sichtbaren Ausführungen einer eigenen Automation lesen. Zeilenereignisse erfordern Zugriff auf die betroffene Zeile. Bei gelöschten Zeilen gilt die bisherige Zuordnung.             |

`platform_automation_run` startet eine eigene gespeicherte Automation sofort (Mindeststufe **editor**). Erforderlich sind Editor-Rechte beim Agenten und gegebenenfalls Lesezugriff auf die Testdatei oder Tabelle. `requestId` ist eine UUID und muss bei Wiederholungen desselben Aufrufs unverändert bleiben; so wird kein zweiter Lauf angelegt. Bei Dateitriggern mit Anhang ist `path` innerhalb des konfigurierten Bereichs erforderlich. Pausierte Automationen sind testbar, Zeitpläne bleiben unverändert. Das Werkzeug meldet die Ausführungs-ID, nicht eine fertige Chatantwort.

Für Zeilenereignisse setzt du in `platform_automation_save` den Auslöser auf `trigger.type: "database"`. Übergib `databaseId`, `tableId` und unter `events` mindestens einen der Werte `created`, `updated` oder `deleted` jeweils einmal. Die IDs findest du über `platform_databases_list` und `platform_database_read` (Mindeststufe **user**, Lesezugriff im Arbeitsplatz der Datenbank). Im Chat und über `platform_automation_runs` enthält das Ereignis `type`, `changedAt`, `databaseId`, `tableId`, `rowId` und `changeId`.

`platform_automation_save` übernimmt auch `description`, `color` und `icon`. Ohne `id` entsteht ein neuer Eintrag; für eine pausierte Kopie sende die gewünschten Eingaben mit `enabled: false`. Eine tägliche Kalenderregel ist `kind: "weekly"` mit allen sieben Wochentagen. Stundenintervalle beginnen zur nächsten vollen UTC-Stunde und laufen anschließend im gewählten Stundenabstand. In Europe/Vienna entspricht dies ebenfalls der vollen Stunde. Bestehende Tagesintervalle bleiben feste Zeitabstände.

`platform_agent_get` liest die Konfiguration eines zugänglichen Agenten einschließlich `recommendedMessages` (Mindeststufe **user**, Benutzerzugriff im Arbeitsplatz erforderlich). Ein Vorschlag kann bearbeitet und als `message` an `platform_automation_save` übergeben werden; dafür ist weiterhin **editor** erforderlich. Gespeichert wird der Nachrichtentext, keine dauerhafte Verknüpfung zum Vorschlag.

`platform_favorites_get` und `platform_favorites_update` lesen bzw. ersetzen die eigene Favoritenliste einschließlich Reihenfolge und Sidebar-Sichtbarkeit (Mindeststufe **user**). Für Automationen lautet der Eintragstyp `automation`. Favoriten gewähren keine Zugriffsrechte: Ihre Anzeige und Nutzung erfordern weiterhin Eigentümerschaft und Editorzugriff.

`platform_xrag_export` exportiert eine eigene Automation mit `kind: "automation"`. `platform_xrag_related_objects` ermittelt die verbundenen Ressourcen und `platform_xrag_saved_package_add` speichert die Auswahl im eigenen Paket. Alle drei benötigen mindestens **Arbeitsplatzadministrator:in** sowie Administratorrechte im Arbeitsplatz des Agenten. Für weitere Ressourcen im Paket müssen die entsprechenden Exportrechte vorliegen.
