---
title: "Automationen"
description: "Neue Chats nach Zeitplan oder bei Datei- und Zeilenereignissen starten."
lang: de
meta:
  app_urls:
    [
      "/app/automation",
      "/app/automation/new",
      "/app/automation/[automationId]",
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
    - "apps/web/app/(main)/app/automation/[automationId]/page.tsx"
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

Wähle unter **Auslöser** die Option **Zeitbasiert** und lege die Wiederholung fest. Den nächsten Termin siehst du beim Zeitplan, in der Übersicht, am Zeitplan-Symbol der Karte und in der Tabellenspalte **Nächste Ausführung**. Die Uhrzeit richtet sich nach der Zeitzone deines Geräts.

Bei ungespeicherten Änderungen zeigt die Vorschau, wann die Automation nach dem Speichern starten würde. Pausierte Automationen und Zeitpläne ohne weiteren Termin sind gekennzeichnet. Bei ereignisbasierten Automationen steht dort **Bei Dateiereignis** oder **Bei Zeilenereignis**.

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

Wähle **Auslöser → Datenbank** und unter **Datenbank und Tabelle** die gewünschte Tabelle. Aktiviere unter **Zeilenereignisse** mindestens eine der Optionen **Zeile erstellt**, **Zeile geändert** oder **Zeile gelöscht**. Du brauchst Lesezugriff auf die Tabelle und mindestens Bearbeitungsrechte im Arbeitsplatz des Agenten.

Jedes passende Ereignis startet einen persönlichen Chat. Der Chat erhält zusätzlich zur Nachricht die Ereignisart, den Zeitpunkt und die IDs von Datenbank, Tabelle, Zeile und Änderung. Zellwerte werden nicht mitgesendet. Soll der Agent aktuelle Werte lesen, braucht er [Zugriff auf die Tabelle](databases.md#einen-agenten-verbinden). Bis zum Abruf können sich die Werte ändern.

Welche Ereignisse einen Chat starten, hängt vom [Zeilenzugriff](databases.md#den-zeilenzugriff-festlegen) deines Kontos ab.

- Bei **Nur eigene Zeilen** zählt die Zuordnung zu deinem Konto, auch wenn jemand anderes die Zeile ändert. Bei Löschungen gilt die bisherige Zuordnung.
- Bei **Nach Filter** muss die Zeile zum Prüfzeitpunkt vorhanden sein und den Lesefilter erfüllen. Löschungen starten daher keinen Chat.
- Bei **Keine Zeilen** startet kein Chat.

schorn.ai prüft den Tabellenzugriff beim Speichern, vor jedem Start und vor der Benachrichtigung. Entfällt der Zugriff, sind die betroffenen Ereignisse auch im Ausführungsverlauf verborgen. Bei entsprechender Berechtigung kannst du Löschungen im [Änderungsverlauf der Tabelle](databases.md#eine-änderung-rückgängig-machen) nachvollziehen.

Das Speichern einer neuen Zeile löst **Zeile erstellt** einmal aus. Auch das Rückgängigmachen einer Änderung und Schreibvorgänge über Agenten, MCP oder das [schorn.ai SDK](documents/sdk.md) zählen als Ereignisse. Unveränderte Werte, Zeilensperren, Spaltenänderungen und XRAG-Importe lösen keine Zeilenereignisse aus.

Änderungen des Agenten in einem durch ein Zeilenereignis gestarteten Chat lösen keine weiteren Zeilenautomationen aus. Das gilt auch nach einem Wechsel des Agenten oder dem Löschen der Automation.

## Sofort testen

Über **Jetzt ausführen** in der Übersicht oder im **Optionen**-Menü beim Bearbeiten startest du die **gespeicherte** Automation sofort. Ungespeicherte Änderungen gehören nicht zum Test. Das funktioniert auch bei pausierten Automationen; Aktivierung und nächster geplanter Termin bleiben unverändert.

Bei Dateiauslösern mit Anhang wählst du eine vorhandene Datei im konfigurierten Ordner. Die Einstellungen für Unterordner, Kopie und Verweis gelten auch beim Test. Bei Zeitplänen, Dateiauslösern ohne Anhang und Zeilenereignissen wird nur die gespeicherte Nachricht gesendet. **Jetzt ausführen** simuliert kein Datei- oder Zeilenereignis.

Nach dem Start öffnet sich der Ausführungsverlauf. Der Eintrag kann zunächst **Wartet** anzeigen, bis der Dienst ihn verarbeitet. Sobald der Chat gestartet wurde, aktualisiert sich der Eintrag automatisch und du kannst den Chat öffnen. Ein erneuter bewusster Klick startet einen weiteren Test.

## Verwalten und Ergebnisse öffnen

Die Suche steht zentriert oberhalb der Liste. Über **Optionen** rechts im Seitenkopf wechselst du zwischen **Karten** und **Tabelle**, sortierst nach Namen und gruppierst nach Anfangsbuchstabe, Auslöser oder Status. Unter **Ansicht speichern** behältst du deine Einstellung; **Zurücksetzen** stellt deine gespeicherte Ansicht wieder her; ohne gespeicherte Einstellung gilt die Standardansicht.

Unter **Einstellungen** vergibst du einen Namen und eine eigene Beschreibung für die App-Karte. Die Beschreibung ist unabhängig von der Nachricht. Im Abschnitt **Darstellung** wählst du Farbe und Symbol aus der gemeinsamen Palette bzw. dem Symboldialog. Über **Weitere Farben** erreichst du in der [Standardpalette](../settings/theme.md#farbauswahl) die bisherigen Farbtöne.

In der Infoansicht stehen unter der Karte die Aktionen für deine gespeicherte Automation. Hier kannst du sie ausführen, als Favorit markieren, bearbeiten oder nach Bestätigung löschen. Wenn du den Arbeitsplatz ihres Agenten administrierst, findest du dort auch die beiden XRAG-Aktionen.

Über den Stern in Karte oder Tabelle fügst du eine Automation zu deinen Favoriten hinzu. Sie erscheint auch auf dem Dashboard und – wenn eingeschaltet – in der Seitenleiste. Unter [Profil → Favoriten](../me/index.md#favoriten-und-ansichten) kannst du sie wie andere Favoriten sortieren oder entfernen. Die Liste lässt sich nach Favoriten gruppieren. Favoriten erweitern keine Berechtigungen.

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

Wenn du den Arbeitsplatz des Agenten administrierst, kannst du eine eigene gespeicherte Automation unter **Info → XRAG exportieren** einzeln herunterladen. Mit **Zu XRAG-Paket hinzufügen** kannst du den Agenten und verbundene Ressourcen wie Dokumentenablagen oder Datenbanken [gemeinsam übertragen](../settings/xrag.md#mehrere-objekte-als-ein-paket-herunterladen). Die benötigten Ressourcen müssen im Paket enthalten oder am Ziel unter ihrer globalen ID verfügbar sein. Bei Zeilenauslösern gilt das für die Datenbank einschließlich der ausgewählten Tabelle. Dateiauslöser für einzelne Chat- oder Transkriptionssitzungen lassen sich nicht übertragen.

## Plattform-MCP und Agentenwerkzeuge

Alle Werkzeuge sind am gemeinsamen Endpunkt `/mcp` verfügbar. Die Automationswerkzeuge benötigen mindestens **editor**. Zusätzlich gelten Eigentümerschaft, Arbeitsplatzrechte und die Zugriffsrechte auf Dateien und Tabellen. Beim Speichern über MCP bleibt dessen Zugriffsstufe auch für spätere Chat-Ausführungen die Obergrenze.

Für schorn.ai-Agenten verlangen `platform_automation_save` und `platform_automation_run` immer deine Bestätigung, auch bei automatischen Aktionen der Stufe **Bearbeiter:in**. So kann ein Agent spätere Ausführungen unter den Werkzeugregeln eines anderen Agenten nicht unbemerkt beauftragen. Die deaktivierte Stufe **Bearbeiter:in** bleibt gesperrt. Externe MCP-Clients verwenden weiterhin ihre erteilte OAuth-Freigabe. Bei einem manuellen Lauf gilt zusätzlich die niedrigere Stufe aus gespeicherter Automation und aktuellem MCP-Aufruf; diese Grenze greift bereits beim Prüfen und Lesen von Dateianhängen.

| Werkzeug                     | Zweck und Einschränkungen                                                                                                                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform_automations_list`  | Eigene Automationen auflisten.                                                                                                                                                                      |
| `platform_automation_save`   | Anlegen oder über `id` aktualisieren. Erfordert Editor-Rechte im Arbeitsplatz des Agenten und Lesezugriff auf die gewählte Ablage oder Tabelle. Wochentage reichen von 0 (Sonntag) bis 6 (Samstag). |
| `platform_automation_delete` | Eigene Automation löschen; gestartete Chats bleiben bestehen.                                                                                                                                       |
| `platform_automation_runs`   | Die letzten 50 sichtbaren Ausführungen einer eigenen Automation lesen. Für Zeilenereignisse gelten die [Leseregeln der Tabelle](#zeilenereignisse).                                                 |

`platform_automation_run` startet eine eigene gespeicherte Automation sofort (Mindeststufe **editor**). Erforderlich sind Editor-Rechte beim Agenten und gegebenenfalls Lesezugriff auf die Testdatei oder Tabelle. `requestId` ist eine UUID und muss bei Wiederholungen desselben Aufrufs unverändert bleiben; so wird kein zweiter Lauf angelegt. Bei Dateitriggern mit Anhang ist `path` innerhalb des konfigurierten Bereichs erforderlich. Pausierte Automationen sind testbar, Zeitpläne bleiben unverändert. Das Werkzeug meldet die Ausführungs-ID, nicht eine fertige Chatantwort.

Für Zeilenereignisse setzt du in `platform_automation_save` den Auslöser auf `trigger.type: "database"`. Übergib `databaseId`, `tableId` und unter `events` mindestens einen der Werte `created`, `updated` oder `deleted` jeweils einmal. Die IDs findest du über `platform_databases_list` und `platform_database_read` (Mindeststufe **user**, Lesezugriff im Arbeitsplatz der Datenbank). Im Chat und über `platform_automation_runs` enthält das Ereignis `type`, `changedAt`, `databaseId`, `tableId`, `rowId` und `changeId`.

`platform_automation_save` übernimmt auch `description`, `color` und `icon`. Ohne `id` entsteht ein neuer Eintrag; für eine pausierte Kopie sende die gewünschten Eingaben mit `enabled: false`. Eine tägliche Kalenderregel ist `kind: "weekly"` mit allen sieben Wochentagen. Stundenintervalle beginnen zur nächsten vollen UTC-Stunde und laufen anschließend im gewählten Stundenabstand. In Europe/Vienna entspricht dies ebenfalls der vollen Stunde. Bestehende Tagesintervalle bleiben feste Zeitabstände.

`platform_agent_get` liest die Konfiguration eines zugänglichen Agenten einschließlich `recommendedMessages` (Mindeststufe **user**, Benutzerzugriff im Arbeitsplatz erforderlich). Ein Vorschlag kann bearbeitet und als `message` an `platform_automation_save` übergeben werden; dafür ist weiterhin **editor** erforderlich. Gespeichert wird der Nachrichtentext, keine dauerhafte Verknüpfung zum Vorschlag.

`platform_favorites_get` und `platform_favorites_update` lesen bzw. ersetzen die eigene Favoritenliste einschließlich Reihenfolge und Sidebar-Sichtbarkeit (Mindeststufe **user**). Für Automationen lautet der Eintragstyp `automation`. Favoriten gewähren keine Zugriffsrechte: Ihre Anzeige und Nutzung erfordern weiterhin Eigentümerschaft und Editorzugriff.

`platform_xrag_export` exportiert eine eigene Automation mit `kind: "automation"`. `platform_xrag_related_objects` ermittelt die verbundenen Ressourcen und `platform_xrag_saved_package_add` speichert die Auswahl im eigenen Paket. Alle drei benötigen mindestens **Arbeitsplatzadministrator:in** sowie Administratorrechte im Arbeitsplatz des Agenten. Für weitere Ressourcen im Paket müssen die entsprechenden Exportrechte vorliegen.
