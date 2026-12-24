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
  last_verified: "2026-12-24"
  source_files:
    [
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatToolApproval.tsx",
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

Ein Agent kann Werkzeuge einsetzen, um Dateien zu lesen oder zu schreiben, im Web zu suchen oder eine Seite abzurufen. Wenn die Konfiguration eine Bestätigung verlangt, wartet er auf deine Entscheidung.

## Plattformaktionen

Plattformwerkzeuge zeigen statt JSON eine Vorschau: Agenten und Dokumentenablagen mit ihrer Info-Ansicht, Dateien mit den üblichen Dateikacheln und der bestehenden Datei-/Transkriptvorschau sowie andere Daten als beschriftete Felder. Die aufklappbare Ergebniskarte unterscheidet Abschluss, Ablehnung und Fehler und besitzt wie die Storage-Werkzeuge einen Schließen-Button. Mehrere Plattformaufrufe teilen sich in der Schrittübersicht ein Plattform-Symbol. Die Vorschau zeigt eine Momentaufnahme der angeforderten beziehungsweise ausgeführten Aktion. HTML-Skripte werden im Chat nicht ausgeführt. Öffne für die interaktive Ansicht den Link zur [Datei in der Ablage](../../app/documents/files.md#html-seiten-und-startdateien).

Ob eine Rückfrage erscheint, legt die Agentenrolle je Stufe fest: **Automatisch**, **Freigabe erforderlich** oder **Aus**. Richtest du den Plattformzugriff neu ein, laufen Aktionen der Stufen **Benutzer:in** und **Bearbeiter:in** automatisch. Aktionen der Stufe **Arbeitsplatzadministrator:in** erfordern eine Freigabe. Die Stufe **Globale:r Administrator:in** ist zunächst ausgeschaltet. Das gilt auch für lesende Aufrufe. Details und das Verhalten bestehender Agenten stehen unter [Plattformzugriff](../edit/plattformzugriff.md).

Hat die Agentenrolle eine direkte Datenbankverbindung, fragt sie vor dem Senden von Nachrichten über den Plattformzugriff auch bei **Automatisch** nach. Das gilt für einzelne Nachrichten, Sprachaufnahmen, mehrere Entwürfe zusammen und das Fortsetzen eines fehlgeschlagenen Chats. Prüfe, welchen Agenten du beauftragst. Er kann auf andere Tabellen zugreifen.

## Eine Rückfrage beantworten

Die Rückfrage unten im Chat erscheint, sobald die laufende Generierung beendet ist und deine Entscheidung angenommen werden kann. Während der Generierung bleibt **Abbrechen** verfügbar. Bei einer offenen, beantwortbaren Rückfrage wird **Abbrechen** ausgeblendet.

1. Lies die angezeigte Aktion und kontrolliere Ziel, URL oder Suchanfrage.
2. Prüfe bei einer Datei den Pfad und über **Inhalt anzeigen** den vorgesehenen Text.
3. Wähle **Erlauben**, wenn genau diese Aktion ausgeführt werden soll, oder **Ablehnen**.
4. Warte, bis die Entscheidung verarbeitet wurde und der Chat weiterläuft.

![Schreibfreigabe mit eingeblendetem Dokumentinhalt](../../assets/chat-freigabe.png)

## Datenbankzeilen

Ist bei einer [Datenbankverbindung der Rolle](../edit/rollen.md#datenbank-anbinden) **Vor Änderungen nachfragen** gewählt, erscheint vor jedem Anlegen, Ändern oder Löschen einer Zeile eine eigene Rückfrage. Prüfe Datenbank, Tabelle und bei bestehenden Zeilen die Zeilen-ID. Vergleiche beim Anlegen oder Ändern auch die vorgeschlagenen Spalten und Werte. Ein Löschauftrag betrifft die ganze Zeile. Öffne bei Unklarheiten die [Datenbank](../../app/databases.md), um den aktuellen Inhalt zu prüfen.

Du brauchst mindestens die Rolle **Bearbeiter:in** im Arbeitsplatz der Datenbank. Die [Zugriffsregeln der Tabelle](../../app/databases.md#den-zeilenzugriff-festlegen) müssen das Lesen und Schreiben der betroffenen Zeile erlauben. Bei einer Änderung gilt das sowohl für die bisherigen als auch für die vorgeschlagenen Werte. Beim Verarbeiten der Freigabe prüft schorn.ai die Rechte erneut. Eine Änderung kann auch an einer zwischenzeitlichen Zeilensperre scheitern.

## Dokument speichern

Beim Schreiben ersetzt der Agent den gesamten Quelltext. Bei HTML, XHTML, CSV und SVG kann der gelesene Text vom Original abweichen. Kontrolliere über **Inhalt anzeigen**, ob der vorgeschlagene Inhalt die vollständige Datei enthält.

Prüfe bei **Dokument speichern?** auch den Zielpfad. Eine gemeinsame Dokumentenablage ist ein anderer Speicherort als die Dateien dieses Chats. Ein leerer Inhalt kann eine leere Datei erzeugen oder vorhandenen Inhalt ersetzen.

Klappe **Dokument schreiben** auf, um das Ergebnis zu prüfen. Nur nach erfolgreichem Schreiben siehst du **Dokument geschrieben** und den Link **Zum Dokument**. Bei **Abgelehnt** hat der Agent die Datei mit diesem Aufruf weder angelegt noch geändert.

## Dateien kopieren oder verschieben

Die Freigabe zeigt Quelle und Ziel. Prüfe beide Pfade: **Verschieben** entfernt die Quelle nach erfolgreicher Übertragung, **Kopieren** behält sie. Vorhandene Zieldateien werden nicht überschrieben. Eine Verschiebung kann wegen der Schreibregel der Quelle oder des Ziels eine Freigabe verlangen.

Die Ergebniskarte unterscheidet die übertragene Datei von der noch laufenden Indexierung. Scheitert das Einreihen, ist die Datei trotzdem bereits am Ziel. Bei einem Teilfehler, etwa beim Entfernen der Quelle, prüfe beide Speicherorte und starte den Transfer nicht unbesehen erneut. Die allgemeinen [Dateiaktionen](../../app/documents/files.md) bieten eine erneute Verarbeitung am Ziel an.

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

- `platform_file_write` speichert ab **Bearbeiter:in** mit Schreibrechten ein vollständiges Text- oder Codeoriginal bis 1 MiB UTF-8. Für eigene oder freigegebene Aktivitätsdateien gibt es `platform_activity_file_write` ab **Benutzer:in** mit Schreibzugriff. Beachte die [Hinweise zur Konfliktprüfung](../edit/plattformzugriff.md#voraussetzungen-und-grenzen).
- `platform_chat_tool_approval`: Exakte offene Werkzeuganfrage freigeben oder ablehnen. Mindeststufe: **Benutzer:in**.
- `platform_chat_read`: Chatnachrichten und Zustand lesen. Mindeststufe: **Benutzer:in**.
- `platform_chat_submit_batch` sendet ab **Benutzer:in** die pausierten Textentwürfe eines zugänglichen Chats. Der Chat muss bereit sein. Eine Agentenrolle mit direkter Datenbankverbindung braucht dafür deine Freigabe.

Die Freigabe einer offenen Anfrage von `database-add-row`, `database-update-row` oder `database-delete-row` gilt jeweils für die angezeigte Zeile und Aktion. Die Ausführung setzt die entsprechende Rollenverbindung und Bearbeitungsrechte im Zielarbeitsplatz voraus.

Die persönliche OAuth-Zustimmung erteilst du im Browser.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).
