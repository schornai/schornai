---
title: "Mit einem Agenten chatten"
description: "Nachrichten senden, Antworten lesen, Nachdenken einstellen und die Generierung stoppen."
lang: de
meta:
  app_urls: ["/agent/[agentId]/[activityId]"]
  required_role: "Benutzer:in (user) oder höher im Arbeitsplatz des Agenten; Zugriff auf das Gespräch."
  role_scope: "Arbeitsplatz des Agenten und zugängliches Gespräch"
  prerequisites: "Ein verfügbares Sprachmodell in der Agentenkonfiguration."
  status: "verfügbar"
  last_verified: "2026-12-27"
  source_files:
    [
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessage.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartHandoff.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_actions/loadAgentInfo.ts",
      "apps/web/app/(main)/agent/_components/AgentInfo.tsx",
      "apps/web/app/_models/getChatAgents.ts",
      "packages/database/src/agent/getChatAgentStyles.ts",
      "apps/realtime/src/chat/agentDelegation.ts",
      "packages/database/src/agent/getAgentChoices.ts",
      "packages/database/src/auth/getWorkerAuthorization.ts",
      "packages/database/src/agent/getAgentDatabases.ts",
      "packages/realtime/src/documents/chat/resolveChatAgent.ts",
      "packages/realtime/src/platform/profileTools.ts",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/page.tsx",
      "apps/web/app/(main)/layout.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ContainerChat.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatComposeMessageSelected.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatComposeMessage.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessageStep.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatStepDetails.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartReasoning.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartToolSupport.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartContextCompression.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatVoiceRecorder.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/VoiceMessagePlayer.tsx",
      "apps/realtime/src/chat/transcribeVoiceMessage.ts",
      "apps/realtime/server.ts",
      "apps/realtime/src/chat/worker.ts",
      "packages/realtime/src/documents/chat/getResponseSuggestions.ts",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessageFooter.tsx",
      "packages/realtime/src/_lib/waitForProviderSynced.ts",
      "packages/realtime/src/documents/chat/queueChat.ts",
      "packages/realtime/src/documents/taskQueue/TaskQueue.ts",
      "packages/realtime/src/documents/chat/retryChatGeneration.ts",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatError.tsx",
      "packages/realtime/src/documents/chat/finalizeInterruptedToolInputs.ts",
      "packages/realtime/src/documents/chat/abortChatGeneration.ts",
      "packages/realtime/src/platform/chatTools.ts",
      "packages/realtime/src/platform/chatReadPage.ts",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatExpirationSettings.tsx",
      "apps/realtime/src/scheduler/expireChat.ts",
      "packages/database/src/chat/setChatExpiration.ts",
      "packages/realtime/src/models/withContextCompression.ts",
      "packages/realtime/src/server/recoverTaskDocuments.ts",
    ]
---

# Mit einem Agenten chatten

Starte einen Chat über **Neuer Chat** am Agenten. Vorhandene Gespräche öffnest du über den [Verlauf](../../activity/index.md).

In der mobilen Chatansicht ist die Fußzeile ausgeblendet, damit unter dem Chat kein zusätzlicher Scrollbereich entsteht. Auf anderen Seiten und in der Desktopansicht findest du dort **Feedback**, **Dokumentation** sowie die Sprach- und Designauswahl.

![Nachrichteneingabe mit Nachdenken, Nachrichtenstapel, Dateiupload und Senden](../../assets/chat-eingabe.png)

Der leere Chat zeigt das Agenten-Icon und den Hinweis **Schreibe deine erste Nachricht**. Wenn der Agent vorgeschlagene Nachrichten hat, erscheinen sie als Kacheln in der Agentenfarbe direkt über der Texteingabe. Ein Klick ersetzt den bisherigen Text und setzt den Fokus ins Eingabefeld. Du kannst den Vorschlag bearbeiten oder mit `Enter` senden; er wird nicht automatisch abgeschickt. Dasselbe gilt beim Einstieg über eine Vorschlagskarte in der Agenteninfo.

## Automatische Kontextkomprimierung

Wenn für das verwendete Modell eine Kontextgröße hinterlegt ist, schätzt schorn.ai vor
jedem Modellaufruf den Umfang von Nachrichten, Anweisungen und Werkzeugdefinitionen.
Es bleiben 15 % Sicherheitsabstand und eine Ausgabereserve von standardmäßig 8.192 Tokens,
begrenzt auf 25 % des Kontextfensters. Ein ausdrücklich angefordertes Ausgabelimit ersetzt
den Standardwert, bleibt aber ebenfalls auf 25 % begrenzt. Die Reserve begrenzt auch die generierte Ausgabe einschließlich modellabhängiger
Reasoning-Tokens. Die Schätzung ist keine exakte Anbieterzählung, insbesondere bei Anhängen.

Bei Platzmangel werden ältere Inhalte und abgeschlossene Werkzeugschritte durch eine
Zusammenfassung ersetzt, ausschließlich für den Modellinput. Der sichtbare und gespeicherte
Chatverlauf bleibt vollständig erhalten. Die aktuelle Nutzeranfrage, Systemanweisungen und
offene Werkzeugaufrufe/Freigaben bleiben bestehen. Das gilt auch für Rollenauswahl und
Rollen mit einem anderen Modell. Ohne hinterlegte Kontextgröße ist die Funktion aus.

Während der Komprimierung erscheint im Chat ein Marker mit dem Summary-Symbol und
„Kontext wird zusammengefasst …“. Nach Erfolg lautet er „Kontext zusammengefasst“.
Bei Fehler oder Abbruch zeigt der Marker den entsprechenden Zustand. Diese Statushinweise
bleiben im gespeicherten Verlauf erhalten; die interne Zusammenfassung selbst wird nicht
als Chatnachricht angezeigt. Sie werden auch über den bestehenden Nachrichtenabruf
`platform_chat_read` als `data-contextCompression`-Bestandteile bereitgestellt.

Zusammenfassungen können Details verlieren, benötigen zusätzliche Modellaufrufe und können
Kosten und Wartezeit erhöhen. Sie werden im laufenden Modellobjekt wiederverwendet, aber
nicht als dauerhafte Chatnachricht gespeichert. Ihre zusätzlichen Tokens sind nicht in der
Nutzungsanzeige der abschließenden Antwort enthalten. Ältere binäre Anhänge werden mit einem
Verweis statt ihres Inhalts zusammengefasst. Passt bereits die aktuelle Anfrage mit ihren
Werkzeugen nicht ins Budget, erscheint ein Fehler; verkleinere die Eingabe oder beginne
einen neuen Chat. Zusammenfassungsaufrufe haben eine eigene Ausgabereserve, die auch
Reasoning-Tokens abdeckt. Eine leere oder vom Anbieter wegen des Ausgabelimits abgeschnittene
Zusammenfassung gilt als fehlgeschlagen. Dann erscheint eine verständliche Fehlermeldung;
es wird kein übergroßer Folgeaufruf gesendet.

## Nachricht senden

1. Beschreibe dein Ziel im Feld **Nachricht…**. Nenne relevante Daten und das gewünschte Format.
2. Hänge bei Bedarf [Dateien](dateien.md) an.
3. Sobald die Anhänge hochgeladen sind, kannst du die Nachricht auch während der Dateiverarbeitung absenden.
4. Wähle **Senden** oder drücke `Enter`. Mit `Shift` + `Enter` fügst du einen Zeilenumbruch ein.
5. Warte auf die Antwort. Wenn eine Werkzeugaktion freigegeben werden muss, erscheint stattdessen eine [Rückfrage](freigaben.md).

Jeder Realtime-Worker kann bis zu vier verschiedene Chats gleichzeitig bearbeiten. Wenn mehrere Worker bereitstehen, übernehmen freie oder weniger ausgelastete Worker neue Chats bevorzugt. Bleiben Chats im Aufgabenstapel, nutzt auch ein einzelner Worker seine weiteren Plätze für kurze Aufträge. Sind alle Plätze belegt, warten weitere Chats im Aufgabenstapel. Innerhalb eines Gesprächs werden Nachrichten weiterhin der Reihe nach verarbeitet. Wie viele Antworten gleichzeitig Text liefern, hängt auch vom Modellserver ab.

Frage konkret nach, wenn dir eine Antwort unklar ist. Beispiel: „Welche Aussagen stammen aus der Datei? Nenne die passende Fundstelle und kennzeichne Vermutungen.“

Beim Senden wartet der Server pro Synchronisationsschritt höchstens 30 Sekunden
auf den Realtime-Dienst. Eine abgelehnte Anmeldung oder eine geschlossene Verbindung
beendet das Warten früher mit einem Fehler. Prüfe bei einem Sendefehler den
Gesprächsverlauf, bevor du die Nachricht erneut sendest.

## Sprachnachricht senden

Ist der Entwurf leer, erscheint rechts in der Eingabe **Aufnehmen** mit einem Mikrofon. Dafür brauchst du Zugriff auf den zugeordneten Transkriptor und ein eingerichtetes lokales oder externes Transkriptionsmodell. Sobald du Text eingibst oder eine Datei anhängst, erscheint an dieser Stelle **Senden**. Entfernst du den Inhalt wieder, kehrt das Mikrofon zurück. Ohne zugeordneten Transkriptor siehst du die normale Texteingabe. Ist ein zugeordneter Transkriptor nicht einsatzbereit, zeigt die Eingabe den Grund an.

Tippe auf **Aufnehmen** und erlaube bei Bedarf den Mikrofonzugriff. Die Aufnahme startet sofort. Die Balken zeigen tiefe bis hohe Frequenzen in der Farbe des Agenten. Mit dem Kreuz verwirfst du die Aufnahme. Der Sendepfeil beendet sie und lädt sie hoch. Nach fünf Minuten stoppt die Aufnahme automatisch. Auch dann entscheidest du, ob du sie sendest oder verwirfst.

Der Server prüft die tatsächliche Aufnahmedauer vor der Transkription. Liegt bereits ein Transkript zur Aufnahme vor, verwendet er dessen korrigierten Text. Lehnt der Server den Versand ab, entfernt **Aufnahme verwerfen** auch die hochgeladene Datei. Ist die Bestätigung wegen eines Verbindungsabbruchs ausgeblieben, kannst du erneut senden. **Recorder schließen** lässt die Datei in diesem Fall im Chat.

Sobald die Aufnahmeansicht nach dem Senden schließt, kannst du den Browser-Tab schließen. Der Server transkribiert die Aufnahme und sendet den erkannten Text an den Agenten. Im Verlauf zeigt die Wellenform die Lautstärke von Anfang bis Ende. Tippe darauf, um das Transkript zu öffnen oder zu schließen. Während der Transkription schimmern die Balken grau und aufgeklappt erscheint **Wird transkribiert …**. Danach trägt die Wellenform die Agentenfarbe. Die beiden runden Tasten starten die Wiedergabe von vorne bzw. spielen sie ab und pausieren sie.

![Sprachnachricht im Verlauf mit aufgeklapptem Transkript](../../assets/chat-sprachnachricht.png)

Bei einem Transkriptionsfehler kannst du im Chat **Erneut versuchen** wählen. Dabei verwendet der Server dieselbe Audiodatei und die aktuelle Transkriptor-Zuordnung. Die Arbeitsplatzverwaltung kann diese Zuordnung in den Agenteneinstellungen ändern. Nach zehn Minuten ohne Ergebnis endet ein Transkriptionsversuch mit einem Fehler.

## Antwort lesen und weiterverwenden

Während der Antwort zeigt der Chat auch Nachdenkabschnitte und Werkzeugergebnisse. Warte nach einer Websuche oder einem Dateiabruf auf den abschließenden Antworttext.

In einer eingeklappten Schrittliste siehst du den aktuellen Nachdenkabschnitt oder Werkzeugaufruf. Wechselt der Agent zum nächsten Schritt, wechselt auch die Vorschau. Sobald er Antworttext schreibt oder die Antwort beendet, verschwindet sie. Um den Gedankentext oder ein Werkzeugergebnis zu lesen, öffne die Schrittliste und wähle den Eintrag. Solange ein Schritt läuft, schimmert seine Beschriftung und daneben dreht sich ein Kreis. Bei reduzierter Bewegung erscheint der Kreis statisch. Ein rotes Kreuz im Kreis zeigt einen Fehler. Wenn ein Werkzeug eine Freigabe oder Anmeldung braucht oder die Ausführung abgelehnt wurde, steht das als Text beim Eintrag.

Für einen Durchlauf mit Werkzeugen hat das Modell bis zu 20 Schritte. In einem Schritt kann es mehrere Werkzeuge aufrufen. Nach einer Werkzeugfreigabe beginnt ein neuer Durchlauf.

Über **Nachricht kopieren** kopierst du den Text einer Antwort in die Zwischenablage. Wenn Nutzungsdaten verfügbar sind, zeigt **Statistik** Eingabe- und Ausgabe-Tokens sowie die Ausgabegeschwindigkeit. Ein Token entspricht je nach Text einem Wort, Wortteil oder Satzzeichen.

## Antwortvorschläge und unterstützende Werkzeuge

Wenn die ausgewählte Rolle [Chat Support](../edit/rollen.md#chat-support) aktiviert hat, kann die KI während des Gesprächs Antwortvorschläge über dem Eingabefeld anbieten. Ein Klick **ergänzt** deinen vorhandenen Entwurf. Du kannst mehrere Vorschläge übernehmen, den Text bearbeiten oder weiterhin frei schreiben. Erst **Senden** übermittelt deine Antwort. Die Vorschläge verschwinden nach deiner nächsten Nachricht; sie sind keine Werkzeugfreigabe.

Chat Support kann außerdem einen sprechenden Namen im Verlauf setzen und die aktuelle Uhrzeit abfragen. Manuell gesetzte Namen bleiben erhalten. Der aktivierte [Taschenrechner](../edit/rollen.md#taschenrechner) liefert Berechnungen als aufklappbares Werkzeugergebnis mit Eingabe, Ergebnis oder Fehlerstatus. Die KI entscheidet anhand der Anfrage und des Rollenprompts, welche aktivierten Werkzeuge sie verwendet.

## Andere Agenten im Chat

Wenn die aktive [Agentenrolle](../edit/rollen.md#agenten-einbinden) die Antwort übergeben darf, kannst du zum Beispiel schreiben „Prüfe den Nachtrag und lass das Rechenbüro nur bei einer Abweichung die Endabrechnung übernehmen.“ Du bleibst im selben Gespräch. Der Hauptagent kann die Antwort auch nach mehreren Werkzeugschritten übergeben.

- **Agenten suchen** erscheint, wenn der Hauptagent die Liste durchblättert oder nach Namen und Beschreibungen sucht. Klappe den Schritt auf, um die Treffer zu sehen. Liegt dem Hauptagenten die vollständige Liste vor, wählt er direkt ohne Suchschritt aus.
- **Übergabe der aktuellen Antwort** erscheint als Linie mit Symbol und Namen des anderen Agenten. Die bisherigen Schritte, Kopieren und Statistik des Hauptagenten stehen darüber. Darunter beendet der andere Agent die Antwort. Aufgeklappte Werkzeugergebnisse verwenden die jeweilige Agentenfarbe.

Ein Klick auf den Namen zeigt bei verfügbarem Agenten die Karte und die aktuellen Details direkt unter der Linie. Über die Symbole auf der Karte kannst du den Agenten als Favoriten markieren, seine Infos öffnen oder ausdrücklich einen **Neuen Chat** beginnen. Für die Bearbeitung brauchst du Administratorrechte im betreffenden Arbeitsplatz. **Schließen** klappt die Ansicht wieder ein.

Der andere Agent erhält aus dem bisherigen Gespräch nur den Kontext, den der Hauptagent für ihn zusammenstellt. Er kann in einem anderen Arbeitsplatz arbeiten und ein anderes Modell verwenden.

Bei einer Übergabe gelten die Werkzeuge und [Freigaben](freigaben.md) der übernehmenden Rolle. Vor einem Datenbank- oder Plattformaufruf prüft schorn.ai deine Zugriffsrechte, die Übergabe und die Berechtigungen der übernehmenden Rolle erneut. Nur der Hauptagent kann nach Agenten für eine Übergabe suchen und die Antwort übergeben. Freigaben und erneute Versuche gehören zur laufenden Antwort. **Deine nächste Nachricht geht wieder an den Hauptagenten**, auch in einem Nachrichtenstapel. Er kann auf den sichtbaren Antworttext Bezug nehmen.

## Nachdenken und Abbrechen

Das Gehirnsymbol schaltet die gewünschte Nachdenken-Option für die Nachricht um. Ob sie wirkt, hängt von Modell und [verpflichtenden Einstellungen](../edit/einstellungen.md) ab.

Während der Generierung kannst du **Abbrechen** wählen. Bereits ausgeführte Werkzeugaktionen werden dadurch nicht rückgängig gemacht. Eine Pause des [Nachrichtenstapels](stapel.md) hält dagegen die noch wartenden Nachrichten zurück.

## Fehler anzeigen und erneut versuchen

Bei einem Fehler erscheint unter den Nachrichten eine kurze rote Fehlerbeschreibung.
Bekannte Kontext-, Dienst-, Werkzeug-, Rollen- und Modellkonfigurationsfehler werden
mit verständlichen Hinweisen angezeigt. Bei anderen Fehlern erscheint die erste Zeile,
bei langen Meldungen gekürzt. Klicke darauf, um die vollständigen verfügbaren
Fehlerdetails aufzuklappen.
**Erneut versuchen** setzt die Antwort mit dem vorhandenen Gesprächsverlauf fort,
ohne deine Nachricht doppelt zu senden. Vorhandene Antworten und Werkzeugergebnisse
bleiben erhalten; wartende Entwürfe werden dabei nicht gesendet. Bereits ausgeführte
Werkzeugaktionen werden nicht rückgängig gemacht. Offene Werkzeugfreigaben musst du
zuerst beantworten. Während des Starts ist der Button gesperrt; schlägt der Start
fehl, bleibt die Fehlermeldung sichtbar und du kannst es erneut versuchen.

## Wenn die Verarbeitung abstürzt

Nach einem erkannten Worker-Ausfall zeigt der Chat einen Fehler und wird wieder
freigegeben. Noch wartende Texte werden pausiert; die unterbrochene Anfrage wird
nicht automatisch wiederholt. Prüfe vorhandene Antworten und bereits ausgeführte
Werkzeugaktionen, bevor du erneut sendest. Die Erkennung benötigt einen laufenden
Realtime-Server und eine erreichbare Datenbank und kann etwa zwei Minuten dauern;
bei Dienstausfällen länger. Details stehen unter
[Aufgabenstapel](../../tasks/index.md#nach-einem-worker-absturz).

Wenn die Übertragung einer Werkzeug-Eingabe abbricht, wird der unvollständige
Aufruf als fehlgeschlagen abgeschlossen und nicht ausgeführt. Beim nächsten
Senden bereinigt schorn.ai auch ältere unterbrochene Aufrufe und verwirft
unvollständige Modellreferenzen. Bereits geschriebener Antworttext und
abgeschlossene Werkzeugaktionen bleiben erhalten. Bei der Fortsetzung erhält das Modell für ältere, unbegrenzte Chatabrufe nur die Anzahl der Nachrichten (`history_omitted`).

War die Eingabe schon vollständig, kann das Werkzeug die Aktion vor dem
Absturz ausgeführt haben, auch wenn das Ergebnis fehlt. Prüfe vor einem
erneuten Versuch zum Beispiel, ob die Datei bereits gespeichert wurde.

## Reiter im Gespräch

- **Chat:** Nachrichten und Antworten.
- **Dateien:** die Dateien dieses Gesprächs.
- **Dokumentation:** der vollständige Dokumentationstext des Agenten; nur bei hinterlegtem Text sichtbar.
- **Info:** die aktuelle Agentenkonfiguration.

Bei ausbleibender Antwort prüfe zuerst offene Werkzeugfreigaben und folge den [Hinweisen zur Fehlerbehebung](../../hilfe/fehlerbehebung.md).

## Chat automatisch löschen

Mit dem **ClockFading-Symbol** neben den Zusatzfunktionen der Chat-Eingabe schaltest du selbstlöschende Chats ein. Ein weiterer Klick schaltet sie aus. Die Frist beträgt immer **12 Stunden ab dem Einschalten**; neue Nachrichten verschieben sie nicht. Der eingeschaltete Button ist in der Primärfarbe hervorgehoben; beim Darüberfahren zeigt der Tooltip den Löschzeitpunkt in der lokalen Zeitzone. Eine freie Dauer oder ein Bestätigungsdialog sind nicht vorgesehen.

Die Funktion muss in den Agenteneinstellungen verfügbar sein. Dort kann sie für neue Chats auch standardmäßig eingeschaltet werden. Bestehende Chats behalten ihre Einstellung. Eine bereits aktive Frist lässt sich weiterhin ausschalten, wenn die Funktion später im Agenten deaktiviert wird.

Bei einem gemeinsam genutzten Chat gilt die Einstellung für alle Beteiligten.

Zum Termin sperrt der Realtime-Dienst den Chat und stoppt laufende Chat- und
Dateiverarbeitung. Er entfernt Nachrichten, Entwürfe, Chat-Dateien und die Einträge
in den Verläufen aller Beteiligten. Dateien aus gemeinsam verwendeten
Dokumenten-Repositories bleiben erhalten. Offene Chatansichten wechseln zum
Verlauf. Auch beim erneuten Öffnen eines alten Chatlinks wirst du zum Verlauf
weitergeleitet. Der Link kann das gelöschte Gespräch nicht wieder anlegen.

Der Realtime-Dienst und die Datenbank müssen laufen. Bei Ausfällen wird die
Löschung nachgeholt; bei Fehlern werden Datei- und Verlaufsbereinigung erneut
versucht. Der Chat bleibt ab Beginn der Löschung gesperrt. Die Löschung ist
endgültig und kann dann auch durch Ausschalten der Frist nicht rückgängig
gemacht werden. Bereits exportierte oder heruntergeladene Kopien, Backups und
Daten bei externen Modell- oder Werkzeuganbietern werden damit nicht gelöscht.
Seit diesem Update erzeugte Modell-Aufgaben werden dem Chat zugeordnet und ihre
Prompt-/Ergebnis-Snapshots ebenfalls bereinigt. Ältere, noch nicht zugeordnete
Aufgaben-Snapshots unterliegen weiterhin der normalen Aufbewahrung von bis zu
24 Stunden.
Technische Löschmarkierungen ohne Nachrichteninhalt bleiben zum Schutz vor
Wiederherstellung erhalten.

## Zugehörige MCP-Werkzeuge

Bei `platform_chat_send` und `platform_chat_read` bleiben `agentId` und `activityId` die des ursprünglichen Gesprächs. Beide Werkzeuge benötigen mindestens **Benutzer:in** und Zugriff auf Agent und Gespräch. Wer den Verlauf lesen darf, sieht die Suchergebnisse unter `tool-agent-search` und nach einer erfolgreichen Übergabe den Zielagenten und den übergebenen Kontext unter `data-agentHandoff`. Die Aufrufe `agent-search` und `agent-handoff` sind an den Antwortdurchlauf des Hauptagenten gebunden und daher keine eigenständigen externen MCP-Werkzeuge.

`platform_agent_get` liefert die Details eines zugänglichen Agenten. Die Namen verbundener Datenbanken und Tabellen erhältst du über `platform_databases_list` ab **Benutzer:in** mit Lesezugriff im jeweiligen Arbeitsplatz. `platform_favorites_get` und `platform_favorites_update` lesen beziehungsweise ersetzen die Favoriten und die Seitenleisteneinstellung des eigenen Kontos. Dafür genügt Stufe **Benutzer:in**. Ein Favorit verleiht keine Zugriffsrechte. Das Aufklappen der Karte ist eine Browserfunktion.

**Mindeststufe:** Benutzer:in. `platform_chat_send` startet einen Chat oder sendet eine Nachricht in einen vorhandenen, zugänglichen Chat. Bei direkt angehängten Dateien kann die Verarbeitung beim Absenden noch laufen. Der Agent wartet auf die Anhänge der Nachricht, bevor er antwortet. `platform_chat_retry` setzt einen fehlgeschlagenen Chat aus dem vorhandenen Verlauf fort. Es benötigt mindestens Benutzerzugriff im Arbeitsplatz und Zugriff auf das Gespräch; es setzt einen Fehlerzustand ohne offene Werkzeugfreigabe voraus, weist beschäftigte Chats ab und sendet keine wartenden Entwürfe. `platform_agent_get` liest die aktuelle Agentenkonfiguration einschließlich der Dokumentation; dafür ist Zugriff auf den Agenten erforderlich. `platform_chat_abort` beendet die laufende Generierung eines Chats mit entsprechender Schreibberechtigung. Die Verarbeitung erfolgt asynchron; beschäftigte Chats werden abgewiesen.

`platform_chat_read` liefert den aktuellen Zustand, Fehlerdetails und die jüngsten 10 Nachrichten. Mit `limit` kannst du 1 bis 20 Nachrichten anfordern. Übergib `nextCursor` aus dem Ergebnis als `cursor`, um ältere Nachrichten zu lesen. Pro Abruf sind höchstens 32 KiB möglich. Für die Inhalte einer einzelnen Nachricht stehen bis zu 16 KiB zur Verfügung. Eine gekürzte Vorschau ist mit `truncated: true` markiert. Bei einem Abruf des eigenen laufenden Chats erhält der Agent nur den Status `current_chat`. Frühere Chatabrufe und andere Werkzeugergebnisse werden ausgeblendet. Agentensuchen und Antwortvorschläge bleiben als Vorschau verfügbar.

Hat die Nachricht einen eigenen `nextCursor`, kannst du den [fehlenden Text nachladen](../edit/plattformzugriff.md#voraussetzungen-und-grenzen). Übergib dafür die `id` der Nachricht als `messageId` und ihren `nextCursor` als `cursor`. Stelle jeden zurückgegebenen Abschnitt `text` vor den bisherigen Text, bis kein `nextCursor` mehr vorliegt.

`platform_calculate` und `platform_current_date_time` bieten dieselbe Berechnung und Uhrzeitfunktion ab Stufe **Benutzer:in**, ohne zusätzliche Ressourcenrechte. `platform_activity_update` benennt eigene Aktivitäten um. `platform_chat_read` enthält auch die Ergebnisse des rolleninternen Tools `chat-response-suggestions`; `platform_chat_send` kann eine ausgewählte Antwort senden. Die rolleninternen Tools `calculator`, `chat-set-label`, `chat-current-date-time` und `chat-response-suggestions` stehen nur bei entsprechender Aktivierung in der ausgewählten Rolle zur Verfügung.

Das Vorbefüllen und Fokussieren des Eingabefelds ist eine reine Browserfunktion und wird nicht als MCP-Werkzeug angeboten. MCP-Clients können den gewünschten Text mit `platform_chat_send` senden.

Verbindung und gemeinsame Berechtigungsregeln: [Plattformzugriff](../../agent/edit/plattformzugriff.md).

`platform_chat_expiration_get` liest die Frist; `platform_chat_expiration_set`
setzt oder deaktiviert sie. Mindeststufe ist **Benutzer:in** mit Zugriff auf den
Arbeitsplatz des Agenten und den konkreten Chat. Änderungen setzen tatsächliche
Teilnahme am Chat voraus; ein höheres Tool-Level ersetzt diese Prüfung nicht.
`seconds` muss 43.200 (12 Stunden) sein; `null`
schaltet die Frist aus. Einschalten erfordert die aktivierte Zusatzfunktion des Agenten. Jede Änderung mit einer Dauer beginnt die Frist neu.
Bereits begonnene Löschungen können nicht zurückgenommen werden.
Kontextkomprimierung läuft ebenfalls bei `platform_chat_send` (Mindestzugriff **user**,
Berechtigung für Agent und Gespräch) automatisch. Es gibt kein separates Komprimierungswerkzeug;
die Prüfung erfolgt zwingend vor jedem betroffenen Modellaufruf. Die Modellgrenze verwalten
globale Administrator:innen mit den Modellwerkzeugen (Mindestzugriff **admin**).

`platform_chat_voice_send` (Mindeststufe **Benutzer**) verarbeitet eine bereits hochgeladene Audiodatei des konkreten Chats. Erforderlich sind Zugriff auf den Arbeitsplatz und das Gespräch, ein zugänglicher Transkriptor mit eingerichtetem lokalem oder externem Transkriptionsmodell sowie ein freier Chat ohne offene Werkzeugfreigabe. Übergib den Dateipfad, die Dauer in Sekunden (bis 300) und bis zu 48 normalisierte Wellenformwerte. Auch bei gespeicherten Transkripten überprüft der Worker die Audiodauer und übernimmt vorhandene Textkorrekturen. Bei fehlender Zuordnung, unzugänglichem Transkriptor oder fehlendem Modell liefert das Werkzeug den Status `unavailable` mit dem jeweiligen Grund. `platform_chat_read` liefert Aufnahmeverweis und Transkript. Mikrofonaufnahme und Wiedergabe benötigen den Browser und sind keine MCP-Werkzeuge.
