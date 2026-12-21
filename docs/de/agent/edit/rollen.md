---
title: "Agentenrollen und Prompts"
description: "Teilaufgaben, automatische Rollenauswahl und Werkzeuge eines Agenten konfigurieren."
lang: de
meta:
  app_urls: ["/agent/[agentId]/edit?view=roles", "/agent/new?view=roles"]
  required_role: "Arbeitsplatzadministrator:in (workspace-admin) oder Administrator:in (admin)."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Eine Aufgabenbeschreibung und bei abweichender Modellauswahl ein verfügbares Sprachmodell."
  status: "verfügbar"
  last_verified: "2026-12-21"
  source_files:
    [
      "apps/web/app/(main)/agent/_components/AgentEditorRole.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorRoleSettings.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorRoleTools.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorRoleDatabaseMounts.tsx",
      "apps/web/app/(main)/agent/_components/AgentInfoRoleDatabases.tsx",
      "apps/realtime/src/chat/tools/database/tools.ts",
      "supabase/migrations/20261221172441_database_row_ownership.sql",
      "supabase/migrations/20261221175316_database_editor_write_protection.sql",
      "packages/database/src/agent/requireDatabaseMounts.ts",
      "packages/database/src/xrag/resource.ts",
      "packages/database/src/xrag/resolveDatabaseReferences.ts",
      "packages/realtime/src/platform/xragTools.ts",
      "packages/database/src/agent/_schemas.ts",
      "apps/realtime/src/chat/selectRole.ts",
      "apps/web/app/(main)/agent/_components/AgentEditorRoleSupport.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorRoleRemoveTool.tsx",
      "apps/realtime/src/chat/tools/support/tools.ts",
      "packages/realtime/src/tools/calculate.ts",
    ]
---

# Agentenrollen und Prompts

Eine **Agentenrolle** definiert das Verhalten der KI für einen bestimmten Aufgabentyp. Sie ist unabhängig von der Arbeitsplatzrolle einer Person. Ein Agent kann eine oder mehrere Rollen besitzen.

![Rollenbereich im Agenteneditor](../../assets/agent-rollen.png)

## Eine Rolle einrichten

1. Öffne im Agenteneditor **Rollen**.
2. Verwende eine vorhandene Rolle oder wähle **Rolle hinzufügen**.
3. Formuliere im Reiter **Prompt** Aufgabe, Antwortformat, Datenbasis und Grenzen.
4. Unter den Einstellungen der Rolle vergibst du einen **Namen** und einen **Hinweis für die Rollenauswahl**.
5. Ergänze unter **Werkzeuge** die benötigten Verbindungen.
6. Speichere den gesamten Agenten.

Bei mehreren Rollen wählt der Agent für eine neue Nachricht eine passende Rolle. Der Hinweis für die Rollenauswahl erklärt, wann diese Rolle zuständig ist. Beispiel: „Für Fragen nach internen Abläufen und Zuständigkeiten; nutze die Wissensablage.“ Der eigentliche Prompt erklärt anschließend, wie die Rolle antworten soll.

## Modelle pro Rolle

Unter **Modell überschreiben** kannst du ein anderes Modell als das Standardmodell des Agenten auswählen. **Nicht überschreiben** übernimmt die allgemeine Einstellung. Auch die Nachdenken-Einstellung lässt sich pro Rolle abweichend setzen.

## Verfügbare Werkzeuge

- [Dokumentenablage anbinden](dokumentenablagen.md): Wissen lesen, suchen und je Freigabemodus schreiben.
- [Datenbank anbinden](#datenbank-anbinden) für den Zugriff auf alle oder einzelne Tabellen.
- [Internet-Zugriff](web.md): Webseiten abrufen oder über einen Suchanbieter suchen.
- [Externes Werkzeug (MCP) anbinden](mcp.md): Funktionen eines eingerichteten externen Dienstes bereitstellen.

**Chat Erweiterung** und **Taschenrechner** lassen sich unter **Werkzeuge** hinzufügen. Das Hinzufügen aktiviert das jeweilige Werkzeug. Seine Reiter bieten Einstellungen, Zurücksetzen und **Werkzeug entfernen** mit Bestätigung. Speichere anschließend den Agenten. **schorn.ai Plattform Zugang** öffnet einen eigenen [Plattformzugriff-Tab](plattformzugriff.md), in dem du die Freigaberegel je Zugriffsstufe einstellst.

Die Reiter und die Rollenübersicht zeigen Chat Support, Taschenrechner und Plattformzugriff in dieser Reihenfolge. Alle drei werden beim Hinzufügen aktiviert; einen separaten Aktiv-Schalter gibt es nicht. **Werkzeug entfernen** entfernt die Konfiguration und den zugehörigen Reiter. Die Änderung gilt dauerhaft nach dem Speichern des Agenten. Über **Werkzeuge** kannst du die Funktion erneut hinzufügen. Ältere deaktivierte Konfigurationen erscheinen nicht als Reiter und können dort wieder hinzugefügt werden.

## Datenbank anbinden

1. Öffne in der Rolle **Werkzeuge → Datenbank anbinden**.
2. Wähle im Reiter **Datenbanken** eine für dich zugängliche [Datenbank](../../app/databases.md).
3. Wähle eine einzelne **Tabelle** oder **Alle aktuellen und künftigen Tabellen**. Die Auswahl der ganzen Datenbank schließt damit auch später angelegte Tabellen ein.
4. Lege die **Berechtigung** fest. Über **Weitere Verbindung** kannst du für jede weitere Tabelle eine eigene Regel vergeben. Jede Tabelle darf pro Rolle nur einmal erfasst sein.
5. Beschreibe im Rollenprompt, wann der Agent welche Tabellen verwenden soll. Speichere den Agenten.

| Berechtigung                  | Verhalten im Chat                                                                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nur lesen**                 | Der Agent kann die Tabellenstruktur lesen, Zeilen suchen und anzeigen. Das ist die Voreinstellung.                                                   |
| **Vor Änderungen nachfragen** | Der Agent liest direkt. Das Anlegen, Ändern und Löschen einer Zeile erfordert jeweils eine [Freigabe im Chat](../chat/freigaben.md#datenbankzeilen). |
| **Lesen und schreiben**       | Der Agent darf Zeilen ohne Rückfrage lesen, anlegen, ändern und löschen.                                                                             |

Für ein Filmtagebuch kannst du etwa **Film** zum Nachschlagen mit **Nur lesen** verbinden und für **Kritik** die Einstellung **Vor Änderungen nachfragen** wählen. Bitte den Agenten im Prompt, den Film zuerst zu suchen, bei mehrdeutigen Treffern nachzufragen und die Kritik über die gefundene Zeilen-ID mit dem Film zu verknüpfen.

Maßgeblich sind immer auch deine Rechte im Arbeitsplatz der Datenbank. Als **Benutzer:in** kannst du lesen, ab **Bearbeiter:in** ohne Schreibschutz auch schreiben. Bei **Schreibschutz für Bearbeiter:innen** kann der Agent nur im Auftrag einer Person mit Administrationsrechten schreiben. Auch eine bestätigte Rückfrage lässt den Schreibschutz bestehen. Bei [Nur eigene Zeilen](../../app/databases.md#den-zeilenzugriff-festlegen) sieht der Agent für Benutzer:innen und Bearbeiter:innen nur deren eigene Zeilen. Auch **Alle aktuellen und künftigen Tabellen** erweitert den Zeilenzugriff nicht. Neu angelegte Zeilen gehören der Person im Chat. Gesperrte Zeilen kann der Agent weder ändern noch löschen. Das Ändern der Tabellenstruktur und das Übertragen von Dateien gehören nicht zu diesen Rollenwerkzeugen. Bei Anhängen sieht der Agent die gespeicherten Dateiangaben.

Sobald eine Verbindung besteht, ersetzen diese Regeln für die Rolle die Datenbankwerkzeuge des [Plattformzugriffs](plattformzugriff.md). Bevor die Rolle über den Plattformzugriff eine Nachricht sendet oder einen fehlgeschlagenen Chat fortsetzt, fragt sie nach. Der beauftragte Agent kann andere Tabellenrechte haben. **Verbindung entfernen** löscht nach Bestätigung und Speichern nur die Verbindung. Entfernst du die letzte, können die allgemeinen Plattformrechte der Rolle wieder Zugriff auf weitere Datenbanken erlauben.

Beim [XRAG-Export](../../settings/xrag.md#datenbanken-mit-agenten-und-automationen-übertragen) bleiben die Tabellenfreigaben und der konfigurierte Plattformzugriff erhalten. Wähle die Datenbank im Paket zusätzlich aus, wenn sie am Ziel fehlt. Der einzelne Agent enthält nur den Verweis. Für eine Verbindung mit einer bestimmten Tabelle brauchst du auch diese Tabelle im Zielarbeitsplatz. In älteren Archiven ohne Datenbankverbindungen musst du die Tabellen nach dem Import neu anbinden.

## Chat Support

Im Reiter **Chat Support** schaltest du drei Funktionen einzeln ein:

- **Chat-Titel setzen**: Der Agent kann einen sprechenden Namen für den Aktivitätseintrag vergeben. Manuell gesetzte Namen bleiben erhalten.
- **Antwortvorschläge anbieten**: Der Agent kann 2–8 kurze Antworten anbieten. Ein Klick ergänzt den aktuellen Entwurf; du kannst die Antwort ändern, ergänzen oder stattdessen frei schreiben. Erst **Senden** übermittelt die Nachricht. Die neuesten Vorschläge ersetzen frühere Vorschläge desselben Antwortdurchlaufs und verschwinden nach der nächsten Nutzernachricht. Die KI kann zusätzlich eine normale Nachricht schreiben.
- **Aktuelles Datum und Uhrzeit abfragen**: Liefert die tatsächliche Uhrzeit zum Aufrufzeitpunkt. Ohne angegebene IANA-Zeitzone gilt UTC; beispielsweise liefert `Europe/Vienna` die österreichische Ortszeit einschließlich Sommerzeit. Die Zeitzone des Nutzers wird nicht automatisch ermittelt.

Die Werkzeuge sind nur für die ausgewählte, entsprechend konfigurierte Agentenrolle verfügbar. Ob und wann das Modell sie aufruft, hängt von der Anfrage und dem Rollenprompt ab.

## Taschenrechner

Der Rechner verwendet den Parser von mathjs mit einer begrenzten numerischen Auswertung. Beispiele: `3283 + 2342`, `23 * 32 + 1`, `(42 + 2) / 34`, `sqrt(5)`, `avg(2;4;5)`, `sum([1,2,3])`, `min(1;2;3)` und `max(1;2;3)`.

Unterstützt werden `+`, `-`, `*`, `/`, `^`, `%`, `mod`, Klammern, `pi`, `e`, `sqrt`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `ln`, `log`, `log10`, `log2`, `abs`, `floor`, `ceil`, `round`, `exp`, `pow`, `sum`, `avg`, `min` und `max`. Winkelfunktionen arbeiten im Bogenmaß; `ln` ist der natürliche Logarithmus, `log` und `log10` verwenden Basis 10. Funktionsargumente können durch Komma oder Semikolon getrennt werden; Dezimalzahlen verwenden einen Punkt.

Ergebnisse sind endliche reelle Zahlen mit JavaScript-Gleitkommapräzision, keine garantierte Dezimal- oder Finanzarithmetik. mathjs übernimmt sowohl das Parsen als auch die Berechnung. Ausdrücke sind auf 32.768 Zeichen, 4.096 Syntaxknoten, 64 verschachtelte Klammern und 256 Syntaxbaum-Ebenen begrenzt. Pro Argument und Klammer-Ebene sind höchstens 128 Operatoren erlaubt; Kommas und Semikolons beginnen ein neues Argument. Diese Grenzen gelten identisch für das Rollenwerkzeug und `platform_calculate`. Lange Zahlenlisten sind damit möglich, während übermäßig verschachtelte Ausdrücke als Werkzeugfehler abgewiesen werden. Zuweisungen, eigene Funktionen, Einheiten, komplexe Zahlen und beliebiger Programmcode sind nicht verfügbar. Ungültige Eingaben erscheinen als Werkzeugfehler; der Agent kann den Ausdruck korrigieren.

## Rolle entfernen

Öffne die Einstellungen der Rolle, wähle **Rolle löschen** und bestätige. Speichere anschließend den Agenten. Entferne nicht alle Rollen: Ohne eine verwendbare Rolle kann der Agent keine Aufgabe bearbeiten.

Eine gute Kontrolle ist ein neuer Chat mit einer passenden und einer unpassenden Anfrage. So erkennst du, ob Rollenauswahl und Prompt die gewünschte Abgrenzung vermitteln.

## Zugehörige MCP-Werkzeuge

`platform_xrag_export` überträgt die Rollen mit ihren Datenbankverweisen. Über `platform_xrag_related_objects` und `platform_xrag_saved_package_add` kannst du die benötigten Datenbanken für ein Paket auswählen. `platform_xrag_preview` und `platform_xrag_import` prüfen die Verweise und übernehmen die Auswahl in einen bestehenden Arbeitsplatz. Für diese Werkzeuge brauchst du mindestens **Arbeitsplatzadministrator:in** und Administrationsrechte im jeweiligen Arbeitsplatz. Für Pakete mit Modellen oder neue Arbeitsplätze ist `platform_xrag_import_admin` mit globaler Administrationsstufe und entsprechenden Rechten nötig. Es gelten die [Beschränkungen für Rollen mit Datenbankverbindungen](plattformzugriff.md#xrag-pakete-und-übertragung).

`platform_agent_create` und `platform_agent_update` speichern Datenbankverbindungen ab Stufe **Arbeitsplatzadministrator:in** mit Administrationsrechten im betroffenen Arbeitsplatz und Lesezugriff auf die gewählten Datenbanken und Tabellen. Jeder Eintrag unter `roles[].databaseMounts` enthält eine eindeutige `id`, die `databaseId` und eine `permission` mit dem Wert `read-only`, `confirm-write` oder `write`. Eine optionale `tableId` begrenzt den Zugriff auf eine Tabelle. Ohne sie gilt die Regel für die ganze Datenbank.

Ab **Benutzer:in** zeigt `database-list` die freigegebene Tabellenstruktur mit `ownRowsOnly` und `editorsReadOnly`. `database-read` liest die zugänglichen Zeilen. `database-add-row`, `database-update-row` und `database-delete-row` legen ab **Bearbeiter:in** je eine Zeile an, ändern oder löschen sie. Die Rollenregel kann dies weiter einschränken. Externe MCP-Clients verwenden dafür die [Plattformwerkzeuge für Datenbanken](../../app/databases.md) mit ihrer eigenen OAuth-Zustimmung.

`platform_agent_get` liest die zugängliche Agentenkonfiguration ab Stufe **Benutzer:in**. `platform_agent_update` speichert Rollen einschließlich `toolCalculator` und `toolChatAwareness` ab Stufe **Arbeitsplatzadministrator:in**; erforderlich sind Administratorrechte im bisherigen und im Zielarbeitsplatz.

`platform_calculate` und `platform_current_date_time` sind ab Stufe **Benutzer:in** verfügbar und verwenden dieselbe Berechnung beziehungsweise Uhrzeitfunktion wie die Rollenwerkzeuge. `platform_activity_update` benennt eigene Aktivitäten um; solche expliziten Namen gelten als manuell gesetzt. `platform_chat_read` liest Nachrichten einschließlich Antwortvorschlägen nur für berechtigte Chats; `platform_chat_send` sendet eine ausgewählte oder frei formulierte Antwort. Vorschläge werden über `chat-response-suggestions` im laufenden Agentenantwortdurchlauf erzeugt, nicht als externer MCP-Schreibzugriff: Sie sind Teil der Modellantwort und dürfen keine Nutzernachricht oder Freigabe vortäuschen.

Die rolleninternen Tools heißen `calculator`, `chat-set-label`, `chat-response-suggestions` und `chat-current-date-time`. Sie benötigen den entsprechenden aktivierten Rollenschalter; Titeländerungen betreffen nur die aktuelle Aktivität des aufrufenden Nutzers. Das Setzen einer höheren Plattform-Werkzeugstufe erweitert keine Benutzerberechtigungen.

Verbindung und gemeinsame Berechtigungsregeln: [Plattformzugriff](../../agent/edit/plattformzugriff.md).
