---
title: "Dateien und Aufnahmen im Chat"
description: "Unterlagen an Nachrichten anhängen und Gesprächsdateien wiederfinden."
lang: de
meta:
  app_urls:
    [
      "/agent/[agentId]/[activityId]",
      "/agent/[agentId]/[activityId]/files/[[...path]]",
    ]
  required_role: "Benutzer:in (user) oder höher; Zugriff auf das Gespräch. Für gemeinsame Ablagen gelten deren zusätzliche Rechte."
  role_scope: "Gespräch beziehungsweise Zielablage"
  prerequisites: "Für Audio- und Videoinhalte: ein in der Agentenrolle zugeordneter Transkriptor."
  status: "verfügbar"
  last_verified: "2026-12-24"
  source_files:
    [
      "apps/web/app/(main)/agent/[agentId]/[activityId]/files/_components/Folder.tsx",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/files/_components/File.tsx",
      "apps/web/app/_components/StorageFilePreview.tsx",
      "apps/web/app/_components/StorageMediaPreview.tsx",
      "apps/realtime/src/chat/tools/documentRepository/storageReadFile.ts",
      "packages/realtime/src/platform/storageTools.ts",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatComposeMessageContext.tsx",
      "packages/realtime/src/documents/storage/createStorageProcessingTask.ts",
      "packages/realtime/src/documents/storage/waitForFileProcessing.ts",
      "apps/web/app/_actions/storageSelectChatFile.ts",
      "packages/database/src/storage/_utils/storageToAgentPath.ts",
      "apps/realtime/src/chat/tools/documentRepository/storageWriteFile.ts",
      "apps/realtime/src/chat/AgentToolSession.ts",
      "packages/database/src/storage/_utils/agentToStoragePath.ts",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartToolStorageWriteFile.tsx",
      "packages/realtime/src/documents/storage/writeStorageFileText.ts",
      "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartToolStorageTransferFile.tsx",
      "packages/realtime/src/documents/storage/selectChatFile.ts",
      "packages/realtime/src/platform/workflowTools.ts",
    ]
---

# Dateien und Aufnahmen im Chat

Du kannst Unterlagen an eine Nachricht anhängen, damit der Agent sie bei der Bearbeitung berücksichtigt. Die Dateien eines Gesprächs findest du außerdem im Reiter **Dateien**.

## Eine Datei an die Nachricht anhängen

1. Öffne das Büroklammermenü **Dateien anhängen** und wähle **Dateien hochladen**.
2. Wähle eine oder mehrere Dateien aus.
3. Formuliere deine Aufgabe und kontrolliere die angezeigten Anhänge.
4. Wähle nach dem Upload **Senden**. Das funktioniert auch mit einer Datei ohne Begleittext.

Schlägt der Upload oder die Übergabe zur Verarbeitung fehl, bleibt **Senden** gesperrt. Entferne den fehlgeschlagenen Anhang über das Kreuz an seiner Kachel und lade ihn bei Bedarf erneut hoch. Bei einer direkt verknüpften Datei zeigt die Kachel den Verarbeitungsstand der Quellablage. Während ein Chat auf seine Anhänge wartet, können andere Chats weiterlaufen.

Die Nachricht erscheint mit ihren Anhängen im Chat. Läuft die Textextraktion oder Transkription noch, wartet der Agent vor seiner Antwort auf die Dateien dieser Nachricht. Du kannst währenddessen den Chat verlassen. Brichst du die Antwort ab, läuft die Dateiverarbeitung weiter. Meldet der Chat einen Verarbeitungsfehler, prüfe die betroffene Datei im Reiter **Dateien**. Dort kannst du sie erneut verarbeiten und anschließend die Antwort im Chat wiederholen.

## Eine vorhandene Datei auswählen

Wähle im Büroklammermenü **Vorhandene Datei auswählen**. Der Dialog zeigt die Dateien des bestehenden Gesprächs und zugängliche Dokumentenablagen. Wähle eine Ablage, öffne bei Bedarf einen Ordner und bestätige eine einzelne Datei. Dateien aus diesem Gespräch und direkt verknüpfte Ablagedateien kannst du schon während der Verarbeitung auswählen. Muss die App eine PDF-, Office- oder Mediendatei in das Gespräch kopieren, warte zuerst auf das Ende ihrer Verarbeitung.

Ist eine Ablagedatei in allen Rollen des Agenten über denselben eindeutigen Pfad erreichbar, wird sie direkt referenziert. Der Agent erhält den tatsächlich eingebundenen Pfad; es entsteht keine zusätzliche Datei. Fehlt eine solche gemeinsame Verbindung, wird eine Kopie mit eindeutigem Namen in den Gesprächsdateien angelegt. Die Quelldatei bleibt unverändert. Dateien dieses Gesprächs können unmittelbar ausgewählt werden.

Eine Referenz verwendet den aktuellen Inhalt der Quelldatei. Die Zugriffsrechte und Agentenverbindungen werden beim Verarbeiten der Nachricht erneut geprüft. Nach geänderten Verbindungen oder entzogenen Rechten kann der Anhang als nicht verfügbar gemeldet werden; wähle ihn dann erneut aus. Eine zuvor angelegte Gesprächskopie ist dagegen unabhängig von späteren Änderungen des Originals.

## Gesprächsdateien öffnen

Der Reiter **Dateien** zeigt Ordner, hochgeladene Unterlagen und gegebenenfalls vom Agenten gespeicherte Dateien. Die Bedienung entspricht der [Dateiansicht](../../app/documents/files.md): Suche im Ordner, Brotkrumennavigation und Ansichtsoptionen.

Öffne eine Datei, um ihre [verfügbaren Ansichten](../../app/documents/files.md#vorschau-und-dateitypen) zu sehen. Unter **Quelltext** kannst du mit Schreibrechten das Original einer Text- oder Codedatei bearbeiten. **Text für KI** zeigt den für die KI lesbaren Text. Bei HTML-Dateien im Chat bleibt das Ausführen von Skripten deaktiviert. Zum Anzeigen einer HTML-Seite mit ihren CSS- und JavaScript-Dateien öffne sie in einer [Dokumentenablage](../../app/documents/files.md#html-seiten-und-startdateien).

Im Reiter **Dateien** kannst du auch UTF-8-Textdateien anlegen und einzelne Dateien umbenennen, nach Bestätigung löschen, herunterladen, in eine beschreibbare Dokumentenablage kopieren oder verschieben und erneut verarbeiten. Diese Änderungen gelten für den gemeinsamen Dateibestand dieser Aktivität. Die erneute Verarbeitung eines Transkripts ersetzt manuelle Textkorrekturen.

Hänge eine über den Reiter **Dateien** hochgeladene Datei anschließend über **Vorhandene Datei auswählen** an die gewünschte Nachricht an oder nenne ihren Pfad in der Aufgabe.

Hat die Agentenrolle eine Dokumentenablage eingebunden, kann der Agent mit **Dokument schreiben** auch direkt im Gespräch speichern. Bitte ihn zum Beispiel, die Termine als iCalendar-Datei unter `/this_conversation/termine.ics` abzulegen. Öffne nach dem Speichern die Datei im Reiter **Dateien** und wähle **Original herunterladen**. Die [Regeln für Textdateien](../../app/documents/files.md#neue-datei-und-text-bearbeiten) gelten auch für Dateinamen ohne Endung.

## Bilder und Medien

Für Fragen zu Bildinhalten braucht der Agent ein Modell mit Bildunterstützung. Prüfe diese Eigenschaft unter **Info → Modell**; die Arbeitsplatzadministration kann ein anderes Modell zuweisen.

**Vorschau** spielt Audio und Video ab. Ist dem Agenten ein Transkriptor zugeordnet, werden Audio- und Videodateien automatisch transkribiert. Unter **Transkription** kannst du [einzelne Abschnitte korrigieren](../../app/transcribe/transkription.md). In der Dateiansicht kannst du eine [Aufnahme als Datei speichern](../../app/transcribe/aufnahme.md). Das Mikrofon in der Chat-Eingabe öffnet die [Sprachnachricht mit automatischem Versand](index.md#sprachnachricht-senden).

## Unterschied zur Dokumentenablage

Gesprächsdateien gehören zum jeweiligen Chat. Eine über die Agentenrolle eingebundene Dokumentenablage ist eine separate, gemeinsame Wissensquelle. Schreibaktionen in dieser Ablage können auch für andere Personen sichtbar werden; prüfe entsprechende [Freigaben](freigaben.md).

Beim Schreiben in eine eingebundene Ablage gelten deren Freigabe und deine eigenen Schreibrechte. Das Schreibwerkzeug legt Text- und Codedateien bis 1 MiB UTF-8 an oder ersetzt ihren gesamten Inhalt. Für HTML, XHTML, CSV und SVG braucht es den vollständigen Quelltext. Das Lesewerkzeug liefert bei diesen Formaten den extrahierten Text. Prüfe deshalb bei einer Freigabe besonders sorgfältig, ob der vorgeschlagene Inhalt vollständig ist.

Extrahiertes Markdown und Transkripte sind für das Schreibwerkzeug schreibgeschützt. Laufende Dateiverarbeitung blockiert konkurrierendes Schreiben. Teilfehler beim Speichern verwenden dieselbe [Wiederherstellung wie der Editor](../../app/documents/files.md#neue-datei-und-text-bearbeiten). Scheitert nur das Einreihen zur Verarbeitung oder Indexierung, meldet das Werkzeug die bereits gespeicherte Datei. Der Agent kann denselben Text erneut speichern.

Kopieren und Verschieben erscheinen im Chat als einklappbare Werkzeugzeilen mit Quelle, Ziel und Status. Klicke auf die Zeile, um Details und nach erfolgreicher Übertragung den Link zur Zieldatei zu öffnen. Die Werkzeugzeile zeigt auch ausstehende Freigaben und abgelehnte Übertragungen. Ein Fehler beim anschließenden Indexieren wird getrennt vom erfolgreichen Transfer angezeigt.

Beim Kopieren oder Verschieben durch den Agenten muss der Zielpfad den Dateinamen enthalten, zum Beispiel `/default/berichte/2026/hello.md`. Fehlende Zielordner werden automatisch angelegt, auch über mehrere Ebenen. Bestehende Dateien werden nicht überschrieben; belegt eine Datei einen benötigten Ordnerpfad, schlägt der Transfer fehl.

## Zugehörige MCP-Werkzeuge

- `platform_chat_send`: Eine Nachricht mit Anhängen absenden. Der Agent wartet vor seiner Antwort auf die laufende Verarbeitung direkt angehängter Dateien. Mindeststufe: **Benutzer:in**; Zugriff auf Agent, Gespräch und Quelldateien erforderlich. Für eine Kopie muss die Verarbeitung der Quelle abgeschlossen sein.
- `platform_chat_file_select`: Datei für einen Chat auswählen oder in den Chat kopieren. Mit `attachmentMode: copy` wird auch eine eingebundene Datei kopiert; `reference` verlangt eine passende Agenteneinbindung. Mindeststufe: **Benutzer:in**; Zugriff auf Chat und Quelldatei erforderlich.
- `platform_chat_draft_files`: Anhänge eines pausierten Entwurfs ersetzen. Mindeststufe: **Benutzer:in**.
- `platform_activity_file_upload`: Datei bis 1 MiB als Base64 hochladen und verarbeiten. Mindeststufe: **Benutzer:in**.
- `platform_activity_file_upload_url`: Uploadadresse für größere Dateien erhalten. Mindeststufe: **Benutzer:in**.
- `platform_file_read` liefert ab **Benutzer:in** mit Leserechten den verfügbaren Text oder das Transkript. `platform_file_download` liefert mit denselben Rechten eine 60 Sekunden gültige Adresse für das Original.
- `platform_activity_file_write` speichert ab **Benutzer:in** mit Schreibzugriff auf die Aktivität Text- und Codeoriginale bis 1 MiB UTF-8. Verwende zum Anlegen `createIfMissing: true`, bei Änderungen den bisherigen Quelltext als `expectedText`. Für HTML, XHTML, CSV und SVG benötigst du dafür das Original. Für eine gemeinsame Ablage verwende `platform_file_write` ab **Bearbeiter:in** mit Schreibrechten.
- `platform_activity_transcription_segment_update` korrigiert oder prüft ab **Benutzer:in** mit Schreibzugriff einen einzelnen Abschnitt der Aktivitätsdatei. Die interaktive Dateiansicht und der Mediaplayer laufen im Browser.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).
