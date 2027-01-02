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
  last_verified: "2026-12-27"
  source_files:
    [
      "apps/web/app/(main)/agent/_components/AgentEditorRoleDelegation.tsx",
      "apps/realtime/src/chat/agentDelegation.ts",
      "apps/realtime/src/chat/prepareAgentRun.ts",
      "apps/realtime/src/chat/worker.ts",
      "packages/realtime/src/models/withContextCompression.ts",
      "packages/database/src/agent/getAgentChoices.ts",
      "packages/realtime/src/documents/chat/resolveChatAgent.ts",
      "packages/database/src/agent/_schemas.ts",
      "packages/realtime/src/platform/tools.ts",
      "packages/realtime/src/platform/registry.ts",
      "packages/realtime/src/platform/chatReadPage.ts",
      "apps/web/app/(main)/agent/_components/AgentEditorRole.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorRoleSettings.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorRoleTools.tsx",
      "apps/web/app/(main)/agent/_components/AgentEditorRoleDatabaseMounts.tsx",
      "apps/web/app/(main)/agent/_components/AgentInfoRoleDatabases.tsx",
      "apps/realtime/src/chat/tools/database/tools.ts",
      "supabase/migrations/20261221172441_database_row_ownership.sql",
      "supabase/migrations/20261221175316_database_editor_write_protection.sql",
      "supabase/migrations/20261224181306_database_row_access_rules.sql",
      "packages/database/src/database/rowAccess.ts",
      "packages/database/src/agent/requireDatabaseMounts.ts",
      "packages/database/src/xrag/resource.ts",
      "packages/database/src/xrag/resolveDatabaseReferences.ts",
      "packages/realtime/src/platform/xragTools.ts",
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

Die Reiter für **Chat Support**, **Taschenrechner**, **Agenten einbinden** und **Plattformzugriff** folgen auf die eingerichteten Datenquellen und Verbindungen. Du aktivierst ein Werkzeug, indem du es hinzufügst. **Werkzeug entfernen** entfernt die Konfiguration und den zugehörigen Reiter. Die Änderung gilt dauerhaft nach dem Speichern des Agenten. Über **Werkzeuge** kannst du die Funktion erneut hinzufügen. Ältere deaktivierte Konfigurationen erscheinen nicht als Reiter und können dort wieder hinzugefügt werden.

## Agenten einbinden

Öffne in der Rolle **Werkzeuge → System → Agenten einbinden**. Wähle im neuen Reiter unter **Verfügbare Agenten**, an wen der Hauptagent die aktuelle Antwort übergeben darf. Speichere anschließend den Agenten.

- **Nur im selben Arbeitsplatz** ist voreingestellt. Der Hauptagent darf andere zugängliche Agenten seines Arbeitsplatzes einbinden.
- **Alle Agenten des Benutzers** schließt andere Arbeitsplätze ein, in denen die Person im Chat den jeweiligen Agenten verwenden darf. Damit können Inhalte auch an ein Modell in einem anderen Arbeitsplatz gelangen.

Die Person im Chat braucht Zugriff auf beide Agenten. Die Einstellung erteilt keine zusätzlichen Rechte. Gibt es im gewählten Bereich keinen anderen zugänglichen Agenten, stehen für diese Nachricht weder Agentensuche noch Übergabe zur Verfügung.

Nenne die wichtigsten Aufgaben gleich am Anfang der Agentenbeschreibung, da schorn.ai lange Beschreibungen für die Auswahl kürzt. Ob die Rolle die vollständige Liste direkt erhält, hängt von der Kontextgröße ihres Modells und der Länge der Liste ab. Bei Platzmangel kann sie die Liste seitenweise durchblättern oder nach Namen und Beschreibungen suchen.

Fehlt die Kontextgröße des Rollenmodells, rechnet schorn.ai für die Agentenauswahl mit 131.072 Tokens. Die automatische Komprimierung bleibt dabei ausgeschaltet. Bei externen Modellen mit kleinerem Kontextfenster können globale Administrator:innen die tatsächliche Größe in den [Modelleinstellungen](../../settings/models.md#externe-modelle) eintragen.

Beschreibe im Prompt, wann die Rolle selbst antworten und wann sie die Antwort übergeben soll. Ein Beispiel wäre „Vergleiche die Mengen auf Lieferschein und Rechnung. Stimmen sie überein, bestätige das selbst. Bei einer Abweichung übergib die Schlussprüfung mit den ermittelten Werten an das Rechenbüro.“

Die Rolle des Hauptagenten benötigt ein Modell, das Werkzeuge aufrufen kann. Der andere Agent erhält den zusammengestellten Kontext, wählt seine eigene Rolle und beendet die Antwort [im selben Chat](../chat/index.md#andere-agenten-im-chat) mit dem dafür konfigurierten Modell. Er kann die Antwort nicht weitergeben. Mit **Werkzeug entfernen** und anschließendem Speichern schaltest du Übergaben für die Rolle aus.

## Datenbank anbinden

1. Öffne in der Rolle **Werkzeuge → Datenbank anbinden**.
2. Wähle im Reiter **Datenbanken** eine für dich zugängliche [Datenbank](../../app/databases.md).
3. Wähle eine einzelne **Tabelle** oder **Alle aktuellen und künftigen Tabellen**.
4. Lege die **Berechtigung** fest. Für unterschiedliche Berechtigungen verbindest du die Tabellen einzeln über **Weitere Verbindung**. Jede Tabelle darf pro Rolle nur einmal erfasst sein.
5. Lege im Rollenprompt fest, wann der Agent die Tabellen verwenden soll. Speichere den Agenten.

| Berechtigung                  | Verhalten im Chat                                                                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nur lesen**                 | Der Agent kann die Tabellenstruktur lesen, Zeilen suchen und anzeigen. Das ist die Voreinstellung.                                                   |
| **Vor Änderungen nachfragen** | Der Agent liest direkt. Das Anlegen, Ändern und Löschen einer Zeile erfordert jeweils eine [Freigabe im Chat](../chat/freigaben.md#datenbankzeilen). |
| **Lesen und schreiben**       | Der Agent darf Zeilen ohne Rückfrage lesen, anlegen, ändern und löschen.                                                                             |

Für den Agenten gelten die [Zugriffsregeln der Tabelle](../../app/databases.md#den-zeilenzugriff-festlegen) und die Rechte der Person im Chat. Ihr gehören auch die neu angelegten Zeilen. Änderungen erfordern mindestens die Rolle **Bearbeiter:in** im Arbeitsplatz der Datenbank und Schreibrechte an der Zeile. Eine Freigabe im Chat erweitert diese Rechte nicht. Gesperrte Zeilen kann der Agent weder ändern noch löschen.

Die Rollenwerkzeuge zeigen bei Anhängen die Dateiangaben an. Sie unterstützen weder Dateiübertragungen noch Änderungen an der Tabellenstruktur.

Die erste Verbindung ersetzt für diese Rolle alle Datenbankwerkzeuge des [Plattformzugriffs](plattformzugriff.md). Bei einer Übergabe oder einem [Auftrag an einen anderen Chat](plattformzugriff.md) gelten für die Bearbeitung die Tabellenrechte und Freigaberegeln der Zielrolle. So kann ein Hauptagent mit **Nur lesen** eine Änderung an einen Schreibagenten weitergeben. Die Änderung setzt deine eigenen Schreibrechte voraus.

**Verbindung entfernen** löscht nach Bestätigung und Speichern nur die Verbindung. Entfernst du die letzte, können die allgemeinen Plattformrechte wieder Zugriff auf weitere Datenbanken erlauben.

Beim [XRAG-Export](../../settings/xrag.md#datenbanken-mit-agenten-und-automationen-übertragen) bleiben die Verbindungsregeln und der Plattformzugriff erhalten. Ein einzeln exportierter Agent enthält nur die Verweise. Fehlen die Datenbank oder benötigte Tabellen am Ziel, nimm die Datenbank ins Paket auf. Bei älteren Archiven ohne Verbindungen musst du die Tabellen nach dem Import anbinden.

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

`platform_agents_list` und `platform_agent_get` lesen ab Stufe **Benutzer:in** die zugänglichen Agenten und ihre Konfiguration. `platform_agent_create` und `platform_agent_update` speichern Rollen einschließlich `toolCalculator`, `toolChatAwareness`, `databaseMounts` und `toolDelegation` ab Stufe **Arbeitsplatzadministrator:in**. Du brauchst Administratorrechte im Zielarbeitsplatz und beim Ändern oder Kopieren auch im bisherigen Arbeitsplatz. In `toolDelegation` aktiviert `active: true` die Übergabe. `scope` beschränkt die Auswahl auf den Arbeitsplatz des Hauptagenten (`workspace`) oder erlaubt alle für die Person im Chat zugänglichen Agenten (`user`).

Die aktive Rolle des Hauptagenten kann mit `agent-handoff` die aktuelle Antwort übergeben. `agent-search` steht ihr für die Suche und das Blättern zur Verfügung, wenn sie die Liste nicht schon vollständig erhält. Externe MCP-Clients können diese Werkzeuge nicht direkt ausführen, weil die Rollenauswahl und die Entscheidung zur Übergabe Teil der Modellantwort sind. Mit `platform_chat_send` und `platform_chat_read` kannst du als **Benutzer:in** mit Zugriff auf Agent und Gespräch eine Anfrage stellen und das Ergebnis abrufen.

`platform_calculate` und `platform_current_date_time` sind ab Stufe **Benutzer:in** verfügbar und verwenden dieselbe Berechnung beziehungsweise Uhrzeitfunktion wie die Rollenwerkzeuge. `platform_activity_update` benennt eigene Aktivitäten um; solche expliziten Namen gelten als manuell gesetzt. `platform_chat_read` liefert für zugängliche Chats eine [begrenzte Vorschau](plattformzugriff.md#voraussetzungen-und-grenzen) mit Antwortvorschlägen. `platform_chat_send` sendet eine ausgewählte oder frei formulierte Antwort. Vorschläge werden über `chat-response-suggestions` im laufenden Agentenantwortdurchlauf erzeugt, nicht als externer MCP-Schreibzugriff: Sie sind Teil der Modellantwort und dürfen keine Nutzernachricht oder Freigabe vortäuschen.

Die rolleninternen Tools heißen `calculator`, `chat-set-label`, `chat-response-suggestions` und `chat-current-date-time`. Sie benötigen den entsprechenden aktivierten Rollenschalter; Titeländerungen betreffen nur die aktuelle Aktivität des aufrufenden Nutzers. Das Setzen einer höheren Plattform-Werkzeugstufe erweitert keine Benutzerberechtigungen.

Zum Speichern von `roles[].databaseMounts` brauchst du Lesezugriff auf die gewählten Datenbanken und Tabellen. Jeder Eintrag enthält eine eindeutige `id`, die `databaseId` und eine `permission` mit dem Wert `read-only`, `confirm-write` oder `write`. Eine optionale `tableId` begrenzt den Zugriff auf eine Tabelle. Ohne sie gilt die Regel für die ganze Datenbank.

Ab **Benutzer:in** zeigt `database-list` die freigegebene Tabellenstruktur mit den Zugriffsregeln. `database-read` liest und filtert die zugänglichen Zeilen. `database-add-row`, `database-update-row` und `database-delete-row` legen ab **Bearbeiter:in** je eine Zeile an, ändern oder löschen sie. Die Rollenregel und der Zeilenzugriff können dies weiter einschränken. Externe MCP-Clients verwenden dafür die [Plattformwerkzeuge für Datenbanken](../../app/databases.md#plattform-mcp-und-agentenwerkzeuge) mit ihrer eigenen OAuth-Zustimmung.

`platform_xrag_export` überträgt die Rollen mit ihren Datenbankverweisen. Über `platform_xrag_related_objects` und `platform_xrag_saved_package_add` kannst du die benötigten Datenbanken für ein Paket auswählen. `platform_xrag_preview` und `platform_xrag_import` prüfen die Verweise und übernehmen die Auswahl in einen bestehenden Arbeitsplatz. Für diese Werkzeuge brauchst du mindestens **Arbeitsplatzadministrator:in** und Administrationsrechte im jeweiligen Arbeitsplatz. Für Pakete mit Modellen oder neue Arbeitsplätze ist `platform_xrag_import_admin` mit globaler Administrationsstufe und entsprechenden Rechten nötig. Es gelten die [Beschränkungen für Rollen mit Datenbankverbindungen](plattformzugriff.md#xrag-pakete-und-übertragung).

Verbindung und gemeinsame Berechtigungsregeln: [Plattformzugriff](../../agent/edit/plattformzugriff.md).
