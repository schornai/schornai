---
title: "Eine Dokumentenablage mit einem Agenten verbinden"
description: "Wissensquellen, Pfade und Schreibfreigaben pro Agentenrolle festlegen."
lang: de
meta:
  app_urls: ["/agent/[agentId]/edit?view=roles"]
  required_role: "Arbeitsplatzadministrator:in (workspace-admin) oder Administrator:in (admin); zusätzlicher Zugriff auf die Ablage."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Bearbeitbarer Agent und zugängliche Dokumentenablage."
  status: "verfügbar"
  last_verified: "2026-12-21"
  source_files:
    [
      "apps/web/app/(main)/agent/_components/AgentEditorRoleDocumentRepositoryMounts.tsx",
      "packages/database/src/storage/_utils/agentToStoragePath.ts",
      "packages/database/src/storage/validatePath.ts",
      "packages/utils/src/resolvePath.ts",
      "apps/web/app/(main)/agent/_components/AgentInfoRoleDocumentRepository.tsx",
      "apps/realtime/src/chat/tools/documentRepository/storageList.ts",
      "apps/realtime/src/chat/tools/documentRepository/storageSearch.ts",
      "packages/realtime/src/tools/documentLink.ts",
      "apps/realtime/src/chat/tools/documentRepository/storageWriteFile.ts",
      "apps/realtime/src/chat/tools/documentRepository/storageReadFile.ts",
      "packages/realtime/src/documents/storage/writeStorageFileText.ts",
      "packages/realtime/src/platform/storageTools.ts",
      "apps/web/app/_components/StorageHistoryDialog.tsx",
      "scripts/film-dashboard.mjs",
      "apps/realtime/src/chat/tools/documentRepository/storageTransferFile.ts",
    ]
---

# Eine Dokumentenablage mit einem Agenten verbinden

Eine Verbindung zur Dokumentenablage macht deren Dateien für eine Agentenrolle erreichbar. Eine Ablage muss vorher [angelegt](../../app/documents/new.md) und mit geeigneten Inhalten befüllt sein.

![Verbindung zur Dokumentenablage mit Pfaden und Berechtigungsmodus](../../assets/agent-ablagen.png)

## Verbindung einrichten

1. Öffne **Agent bearbeiten → Rollen** und die gewünschte Rolle.
2. Wähle unter **Werkzeuge** die Aktion **Dokumentenablage anbinden**.
3. Wähle im neuen Bereich **Dokumentenablage** die gewünschte Quelle.
4. Lege **Pfad in der Dokumentenablage** fest, beispielsweise `/handbuch` für einen Teilbereich oder `/` für die gesamte Ablage.
5. Lege **Pfad für den Agent** fest, zum Beispiel `/wissen`. Unter diesem Namen spricht der Agent die Verbindung an.
6. Wähle den Berechtigungsmodus und speichere den Agenten.

Beispiel: Der Ordner `/handbuch` aus einer Ablage erscheint für den Agenten unter `/wissen`. Eine dortige Datei `urlaub.md` erreicht er dann über `/wissen/urlaub.md`. Verwende bei mehreren Verbindungen unterscheidbare Agentenpfade.

## Schreibmodi

| Einstellung                           | Verhalten                                                                |
| ------------------------------------- | ------------------------------------------------------------------------ |
| **Nur lesen**                         | Der Agent kann Inhalte lesen und verfügbare Suchfunktionen nutzen.       |
| **Lesen und Schreiben (nachfragen)**  | Schreibaktionen benötigen eine [Freigabe im Chat](../chat/freigaben.md). |
| **Lesen und Schreiben (automatisch)** | Schreibaktionen können ohne diese einzelne Rückfrage ausgeführt werden.  |

Für das Lesen braucht das Konto der chattenden Person mindestens die Benutzerrolle im Arbeitsplatz der Ablage; zum Schreiben mindestens die Bearbeiterrolle. Wähle zusätzlich den passenden Schreibmodus an der Verbindung. Verwende vollständige Agentenpfade wie `/wissen/urlaub.md`; Pfadsegmente wie `..` werden bei Dateiänderungen und Transfers abgelehnt.

Beim Auflisten, Suchen, Lesen und Speichern von Ablagedateien erhält der Agent in `appUrl` einen direkt verwendbaren Link. Er enthält die lokale ID der Ablage und den tatsächlichen Pfad. Für weitere Werkzeugaufrufe verwendet der Agent weiterhin den eingebundenen Pfad. Dateien unter `this_conversation/` erhalten keinen Ablagelink.

## Dateien durch den Agenten übertragen

Das Lesewerkzeug liefert den [für die KI verfügbaren Inhalt](../../app/documents/files.md#vorschau-und-dateitypen). Bei HTML, XHTML, CSV und SVG ist das der extrahierte Text. Das Schreibwerkzeug ersetzt dagegen die gesamte Originaldatei und braucht dafür den vollständigen Quelltext. Es akzeptiert Text- und Codedateien bis 1 MiB UTF-8. Extrahierte Inhalte und Transkripte kann es nicht ändern.

Beschränke die Schreibfreigabe auf den benötigten Teil der Ablage. Im Beispiel **Filmdashboard** darf der Agent **Filmstatistik** in den Ordner `/data` schreiben. So kann er `statistics.json` aktualisieren, während die Startseite und die Skripte außerhalb seines Schreibbereichs bleiben.

Im **Versionsverlauf** der Ablagedatei siehst du bei Änderungen durch den Agenten dessen Namen und die Person, die ihn verwendet hat. Mit Schreibrechten für die Ablage kannst du [zwei Stände vergleichen](../../app/documents/files.md#zwei-dateiversionen-vergleichen) und bei Bedarf [eine frühere Version wiederherstellen](../../app/documents/files.md#eine-frühere-version-wiederherstellen). Das gilt auch bei automatisch freigegebenen Schreibaktionen.

Mit eingebundenen Ablagen stehen auch die Werkzeuge **Datei kopieren** und **Datei verschieben** zur Verfügung. Der Agent verwendet seine eingebundenen Pfade; Gesprächsdateien liegen unter `this_conversation/`. Quelle und Ziel sind vollständige Dateipfade. Fehlende Zielordner werden automatisch angelegt. Die Dateiendung bleibt gleich; eine vorhandene Zieldatei wird nicht überschrieben.

Kopieren benötigt einen lesbaren Quellpfad und einen beschreibbaren Zielpfad. Beim Verschieben muss auch die Quelle beschreibbar sein. Verlangt eine betroffene Schreibverbindung eine Rückfrage, wartet das Werkzeug auf die Freigabe mit angezeigtem Quell- und Zielpfad.

Verarbeitete Inhalte bleiben erhalten; im Ziel einer Ablage wird die Indexierung eingereiht. Ordner und Stapeltransfers werden nicht unterstützt.

## Weitere Verbindungen und Entfernen

Mit **Weitere Verbindung** fügst du zusätzliche Quellen hinzu. **Verbindung löschen** entfernt nach Bestätigung die ausgewählte Zuordnung aus der Rolle; speichere anschließend den Agenten. Die zugrunde liegende Dokumentenablage wird dadurch nicht gelöscht.

Wenn der Agent nichts findet, prüfe Pfad, Berechtigungen, abgeschlossene Dateiverarbeitung und die [Suchindex-Einstellungen](../../app/documents/edit.md).

## Zugehörige MCP-Werkzeuge

Mit `platform_file_read` liest du ab **Benutzer:in** mit Lesezugriff den verfügbaren Text oder das Transkript. `platform_file_download` liefert mit denselben Rechten einen 60 Sekunden gültigen Link zum Original. `platform_file_write` benötigt mindestens **Bearbeiter:in** und Schreibrechte an der Ablage. Bei Änderungen dient der bisherige Quelltext als `expectedText` zur Konfliktprüfung.

Über den [Plattformzugriff](plattformzugriff.md) listet `platform_file_history` die Dateiversionen oder den Papierkorb auf. `platform_file_compare` liefert die Texte zweier gespeicherter Versionen derselben Datei bis 1 MiB je Stand. `platform_file_restore` stellt einen Eintrag wieder her. Alle drei Werkzeuge benötigen mindestens die Stufe **Bearbeiter:in** und Schreibrechte an der Ablage. Eine eingebundene Ablage allein aktiviert diese Werkzeuge nicht. Die [Dateianleitung](../../app/documents/files.md#zugehörige-mcp-werkzeuge) beschreibt die Grenzen für Versionen, Fristen und belegte Dateipfade.
