---
title: "Werkzeugaktionen prüfen und freigeben"
description: "Schreibvorgänge, Webabrufe und Websuchen im Chat verstehen und bestätigen."
lang: de
meta:
  app_urls: ["/agent/[agentId]/[activityId]"]
  required_role: "Benutzer:in (user) oder höher; Zugriff auf das Gespräch und erforderliche Rechte am Ziel."
  role_scope: "Gespräch und Zielressource"
  prerequisites: "Für die Anzeige einer Freigabe: ein Werkzeug mit aktivierter Bestätigung in der Agentenrolle."
  status: "verfügbar"
  last_verified: "2026-12-26"
  source_files:
    [
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatToolApproval.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_actions/loadApprovalTable.ts",
      "packages/database/src/database/getDatabaseCatalog.ts",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/PlatformToolPreview.tsx",
      "apps/web/app/_components/StorageFilePreview.tsx",
      "apps/realtime/src/chat/tools/documentRepository/storageWriteFile.ts",
      "apps/realtime/src/chat/tools/database/tools.ts",
      "supabase/migrations/20261221175316_database_editor_write_protection.sql",
      "supabase/migrations/20261224181306_database_row_access_rules.sql",
      "packages/database/src/database/rowAccess.ts",
      "apps/realtime/src/chat/worker.ts",
      "packages/database/src/auth/getWorkerAuthorization.ts",
      "packages/realtime/src/platform/registry.ts",
      "packages/realtime/src/platform/chatReadPage.ts",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatComposeMessageContext.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatCancelGeneration.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatToolApprovalStorageWriteFile.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartToolStorageWriteFile.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatToolApprovalStorageTransferFile.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartToolStorageTransferFile.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartToolWebFetch.tsx",
    ]
---

# Werkzeugaktionen prüfen und freigeben

Agenten können mit Werkzeugen beispielsweise Dateien bearbeiten, Tabellen abfragen oder im Web suchen. Wenn die Konfiguration eine Bestätigung verlangt, wartet der Agent auf deine Entscheidung.

## Plattformaktionen

Klappe eine Plattformaktion auf, um die Anfrage oder ihr Ergebnis zu prüfen. Bei Agenten und Ablagen siehst du die Infos, bei Dateien die Datei- oder Transkriptvorschau. Die Karte zeigt den Stand zum Zeitpunkt der Aktion und ob sie abgeschlossen, abgelehnt oder fehlgeschlagen ist. HTML-Skripte bleiben im Chat deaktiviert. Für die interaktive Ansicht öffne die [Datei in der Ablage](../../app/documents/files.md#html-seiten-und-startdateien).

Die Agentenrolle legt für jede Zugriffsstufe fest, wann der Agent nachfragt. Bei **Freigabe erforderlich** liest er Daten automatisch. Bevor er Daten anlegt, ändert oder löscht, wartet er auf deine Freigabe. Bei **Automatisch** darf er auch ohne Rückfrage schreiben. **Aus** sperrt die Stufe einschließlich der Lesezugriffe. Die Voreinstellungen und die Aktionen, die immer eine Bestätigung erfordern, findest du unter [Plattformzugriff](../edit/plattformzugriff.md).

## Eine Rückfrage beantworten

Die Rückfrage unten im Chat erscheint, sobald die laufende Generierung beendet ist und deine Entscheidung angenommen werden kann. Während der Generierung bleibt **Abbrechen** verfügbar. Bei einer offenen, beantwortbaren Rückfrage wird **Abbrechen** ausgeblendet.

1. Lies die angezeigte Aktion und kontrolliere Ziel, URL oder Suchanfrage.
2. Prüfe bei einer Datei den Pfad und über **Inhalt anzeigen** den vorgesehenen Text.
3. Wähle **Erlauben**, wenn genau diese Aktion ausgeführt werden soll, oder **Ablehnen**.
4. Warte, bis die Entscheidung verarbeitet wurde und der Chat weiterläuft.

![Schreibfreigabe mit eingeblendetem Dokumentinhalt](../../assets/chat-freigabe.png)

## Dokument speichern

Beim Schreiben ersetzt der Agent den gesamten Quelltext. Bei HTML, XHTML, CSV und SVG kann der gelesene Text vom Original abweichen. Kontrolliere über **Inhalt anzeigen**, ob der vorgeschlagene Inhalt die vollständige Datei enthält.

Prüfe bei **Dokument speichern?** auch den Zielpfad. Eine gemeinsame Dokumentenablage ist ein anderer Speicherort als die Dateien dieses Chats. Ein leerer Inhalt kann eine leere Datei erzeugen oder vorhandenen Inhalt ersetzen.

Klappe **Dokument schreiben** auf, um das Ergebnis zu prüfen. Nur nach erfolgreichem Schreiben siehst du **Dokument geschrieben** und den Link **Zum Dokument**. Bei **Abgelehnt** hat der Agent die Datei mit diesem Aufruf weder angelegt noch geändert.

## Dateien kopieren oder verschieben

Die Freigabe zeigt Quelle und Ziel. Prüfe beide Pfade: **Verschieben** entfernt die Quelle nach erfolgreicher Übertragung, **Kopieren** behält sie. Vorhandene Zieldateien werden nicht überschrieben. Eine Verschiebung kann wegen der Schreibregel der Quelle oder des Ziels eine Freigabe verlangen.

Die Ergebniskarte unterscheidet die übertragene Datei von der noch laufenden Indexierung. Scheitert das Einreihen, ist die Datei trotzdem bereits am Ziel. Bei einem Teilfehler, etwa beim Entfernen der Quelle, prüfe beide Speicherorte und starte den Transfer nicht unbesehen erneut. Die allgemeinen [Dateiaktionen](../../app/documents/files.md) bieten eine erneute Verarbeitung am Ziel an.

## Datenbankzeilen

Bei einer [Datenbankverbindung](../edit/rollen.md#datenbank-anbinden) mit **Vor Änderungen nachfragen** bestätigst du das Anlegen, Ändern oder Löschen jeder Zeile einzeln. Prüfe Datenbank, Tabelle, Zeilen-ID und die vorgeschlagenen Werte. Beim Löschen entfällt die gesamte Zeile. Vergleiche bei Bedarf den aktuellen Stand in der [Datenbank](../../app/databases.md).

Du brauchst mindestens die Rolle **Bearbeiter:in** im Arbeitsplatz der Datenbank. Die [Lese- und Schreibregeln](../../app/databases.md#den-zeilenzugriff-festlegen) müssen bei Änderungen sowohl die bisherigen als auch die neuen Werte erlauben. schorn.ai prüft die Rechte bei der Freigabe erneut. Eine inzwischen gesperrte Zeile kann der Agent nicht ändern.

Übernimmt ein anderer Agent die Antwort, gelten seine eigenen Freigaberegeln. Bei einer [Übergabe](index.md#andere-agenten-im-chat) bestätigst du seine Aktionen im laufenden Chat. Wenn der Hauptagent einen anderen Chat beauftragt, findest du offene Freigaben dort. Eine Bestätigung zum Absenden der Nachricht gibt keine spätere Tabellenänderung frei.

Bei einer Übergabe zeigt die Freigabe den Namen der Datenbank und der Tabelle an. Fehlen die Namen, kannst du sie mit **Erneut versuchen** laden. Die IDs und die geplante Änderung bleiben sichtbar. Wenn du das Ziel nicht sicher zuordnen kannst, wähle **Ablehnen**.

## Konto für ein externes Werkzeug verbinden

Bei **Konto verbinden** siehst du, welcher MCP-Dienst die Anmeldung verlangt. Die Karte nennt den Hostnamen, den im Agenten vergebenen Namen und die angeforderte Aktion. **Verfügbare Werkzeuge laden** bedeutet, dass der Agent zunächst die Werkzeugliste abfragt. Mit **Mein Konto verbinden** startest du die persönliche Anmeldung beim Anbieter. Danach setzt der Chat den wartenden Aufruf fort. [Mehr zu MCP-Verbindungen](../edit/mcp.md)

## Webzugriffe

**Webseite abrufen** lädt die angegebene URL herunter, speichert sie und verarbeitet sie. **Web durchsuchen** sendet die angezeigte Suchanfrage an den konfigurierten Suchanbieter. Eine Freigabe für die Suche ist nicht automatisch eine Freigabe für einen späteren Abruf.

![Ergebnis einer Websuche mit Quellen](../../assets/chat-websuche.png)

Werkzeugkarten können **Wird ausgeführt**, **Wartet auf Freigabe**, **Abgelehnt**, **Abgeschlossen** oder einen Fehler anzeigen. Öffne bei Bedarf die Details und Quellen. Für den vollständigen Inhalt einer Fundstelle bitte den Agenten, die verlinkte Seite abzurufen.

Bei Fetch kann der Download erfolgreich sein, während die Textverarbeitung scheitert oder kein Transkriptor für Audio/Video konfiguriert ist. **Datei gespeichert** und **Text für den Agenten verfügbar** sind daher unterschiedliche Ergebnisse.

Bei langen Texten zeigt die Werkzeugkarte die ersten 10.000 Zeichen und die Gesamtlänge. Über die Dateikachel kannst du die gespeicherte Datei öffnen. Der Agent kann weitere Abschnitte aus dieser Datei lesen.

## Wenn eine Entscheidung nicht gesendet werden konnte

Verwende **Erneut versuchen**, wenn die Oberfläche diesen Fehler anzeigt. Wiederhole nicht unbesehen die gesamte Aufgabe, wenn eine Schreibaktion möglicherweise schon ausgeführt wurde. Kontrolliere zuerst den Zielinhalt.

Die einzelne Freigabe ändert keine Arbeitsplatzrechte. Bei automatisch erlaubten Werkzeugen kann eine Rückfrage entfallen; die [Agentenkonfiguration](../edit/rollen.md) legt dies fest.

## Zugehörige MCP-Werkzeuge

- `platform_databases_list` und `platform_database_read` zeigen ab **Benutzer:in** Namen und IDs der Datenbanken und Tabellen, die du im jeweiligen Arbeitsplatz lesen darfst.
- `platform_chat_tool_approval`: Exakte offene Werkzeuganfrage freigeben oder ablehnen. Mindeststufe: **Benutzer:in**.
- `platform_chat_read` zeigt ab **Benutzer:in** mit Zugriff auf Agent und Gespräch die jüngsten Nachrichten, den Status und offene Freigaben. Bei `inputOmitted: true` fehlt die Eingabe in der Vorschau. Prüfe die Aktion im Chat. Für den [seitenweisen Abruf](../edit/plattformzugriff.md#voraussetzungen-und-grenzen) gelten maximal 32 KiB pro Ergebnis.
- `platform_chat_submit_batch` sendet ab **Benutzer:in** die pausierten Textentwürfe eines zugänglichen Chats. Der Chat muss bereit sein. Für das Absenden gilt die [Plattformregel](../edit/plattformzugriff.md) der sendenden Rolle.
- `platform_file_write` speichert ab **Bearbeiter:in** mit Schreibrechten ein vollständiges Text- oder Codeoriginal bis 1 MiB UTF-8. Für eigene oder freigegebene Aktivitätsdateien gibt es `platform_activity_file_write` ab **Benutzer:in** mit Schreibzugriff. Beachte die [Hinweise zur Konfliktprüfung](../edit/plattformzugriff.md#voraussetzungen-und-grenzen).

Die Freigabe einer offenen Anfrage von `database-add-row`, `database-update-row` oder `database-delete-row` gilt jeweils für die angezeigte Zeile und Aktion. Die Ausführung setzt die entsprechende Rollenverbindung und Bearbeitungsrechte im Zielarbeitsplatz voraus.

Die persönliche OAuth-Zustimmung erteilst du im Browser.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).
