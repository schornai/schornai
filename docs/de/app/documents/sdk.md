---
title: "schorn.ai SDK für HTML-Seiten"
description: "Tabellen, Dateien, Transkriptionen und das eigene Profil in einer HTML-Seite verwenden, Live-Änderungen abonnieren und Aufrufe prüfen."
lang: de
meta:
  app_urls: ["/app/documents/[documentRepositoryId]/files/[[...path]]"]
  required_role: "Benutzer:in für die Vorschau und zum Lesen. Bearbeiter:in für Änderungen an Dateien oder Zeilen und zum Starten einer Transkription."
  role_scope: "Arbeitsplatz der HTML-Seite und Arbeitsplatz jeder verwendeten Ressource"
  prerequisites: "Angemeldetes Konto, HTML-Datei und schornai-manifest.json im selben Ordner. Für Tabellen, Dateiänderungen und Dateiverarbeitung muss der Realtime-Dienst erreichbar sein."
  status: "verfügbar"
  last_verified: "2026-12-25"
  source_files:
    - "apps/web/app/_components/StorageHtmlFrame.tsx"
    - "apps/web/app/_components/StorageHtmlSdkApproval.tsx"
    - "apps/web/app/_components/StorageHtmlSdkLog.tsx"
    - "apps/web/app/_components/StorageHtmlSdkRow.tsx"
    - "apps/web/app/_components/StorageFilePreview.tsx"
    - "apps/web/app/_actions/storageHtmlSdk.ts"
    - "apps/web/lib/htmlPreview.ts"
    - "apps/web/lib/htmlSdk/audit.ts"
    - "apps/web/lib/htmlSdk/client.ts"
    - "apps/web/lib/htmlSdk/dispatch.ts"
    - "apps/web/lib/htmlSdk/manifest.ts"
    - "apps/web/lib/htmlSdk/path.ts"
    - "apps/web/lib/htmlSdk/tables.ts"
    - "apps/web/lib/htmlSdk/files.ts"
    - "packages/realtime/src/documents/storage/writeStorageFileText.ts"
    - "apps/web/lib/htmlSdk/profile.ts"
    - "apps/web/lib/htmlSdk/renewal.ts"
    - "apps/web/lib/htmlSdk/log.ts"
    - "apps/web/lib/htmlSdk/Subscriptions.tsx"
    - "apps/web/lib/htmlSdk/useHtmlSdk.ts"
    - "apps/web/lib/storageFileOperations.ts"
    - "packages/realtime/src/documents/storage/createStorageProcessingTask.ts"
    - "packages/realtime/src/tools/readDatabaseRows.ts"
    - "packages/database/src/database/_validation.ts"
    - "packages/database/src/database/changeDatabaseRow.ts"
    - "supabase/migrations/20261225070725_database_reviewed_row_changes.sql"
    - "packages/database/src/database/getDatabaseColumns.ts"
    - "packages/database/src/database/getDatabaseRowPage.ts"
    - "packages/database/src/database/getDatabaseTableDefinition.ts"
    - "packages/database/src/database/getDatabaseRowAccess.ts"
    - "packages/database/src/database/setTableRowAccess.ts"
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
    - "packages/database/src/database/rowAccess.ts"
    - "supabase/migrations/20261221172442_database_admin_access.sql"
    - "packages/realtime/src/platform/storageTools.ts"
    - "packages/realtime/src/platform/databaseTools.ts"
    - "packages/realtime/src/platform/profileTools.ts"
---

# schorn.ai SDK für HTML-Seiten

Mit `window.schornai` kann eine HTML-Seite in der [Vorschau einer Dokumentenablage](files.md#html-seiten-und-startdateien) Daten aus einer Tabelle, einem Ordner oder deinem Profil verwenden. Die Seite läuft im isolierten iframe. **Jeder Aufruf verwendet die Rechte der Person, die die Vorschau geöffnet hat.** Das Manifest beschränkt die Auswahl zusätzlich. Du brauchst weder einen API-Schlüssel noch ein Passwort im HTML.

[Beispiel](#eine-eigene-seite-anlegen) · [Freigaben](#freigaben-festlegen) · [Tabellen](#tabellenzeilen-lesen-und-ändern) · [Zeilenzugriff](#zeilenzugriff-und-schreibschutz) · [Dateien](#dateien-und-ordner-verwenden) · [Transkription](#transkription-starten-und-lesen) · [Live-Änderungen](#live-änderungen-abonnieren) · [Sitzung](#automatische-sitzungserneuerung) · [Profil](#eigenes-profil-lesen) · [Protokoll](#sdk-protokoll-öffnen)

## Eine eigene Seite anlegen

Die folgende Seite zählt die Zeilen einer Tabelle und aktualisiert die Anzahl bei Änderungen. Das Beispiel verwendet eine Aufgabenliste. Du kannst jede Tabelle verwenden, die du lesen darfst.

Lege in einer Dokumentenablage einen eigenen Ordner für die Seite an. Erstelle darin über [Optionen → Neu → Neue Datei](files.md#neue-datei-und-text-bearbeiten) die beiden folgenden Dateien. Dafür brauchst du Bearbeitungsrechte in der Ablage.

Die isolierte Vorschau blockiert das Absenden von HTML-Formularen. Verwende zum Speichern einen Button mit `type="button"` und rufe im Klick-Handler das SDK auf. Mit `form.reportValidity()` kannst du vorher die Eingaben prüfen.

### 1. schornai-manifest.json

Ersetze `databaseId` und `tableId` durch die IDs deiner Datenbank und Tabelle. Im Tabellenlink `/app/databases/{databaseId}?table={tableId}` steht die Datenbank-ID im Pfad und die Tabellen-ID hinter `?table=`. Auch [MCP-Werkzeuge](#zugehörige-mcp-werkzeuge) liefern die IDs.

```json
{
  "version": 1,
  "resources": {
    "tasks": {
      "type": "table",
      "databaseId": "11111111-1111-4111-8111-111111111111",
      "tableId": "22222222-2222-4222-8222-222222222222",
      "access": "read"
    }
  }
}
```

`tasks` ist der frei gewählte Name für die Tabelle. Verwende im JavaScript denselben Namen wie im Manifest.

### 2. index.html

```html
<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <title>Aufgabenübersicht</title>
    <script src="./schornai-sdk.js" defer></script>
  </head>
  <body>
    <h1>Aufgabenübersicht</h1>
    <p id="count" aria-live="polite">Lade Aufgaben …</p>
    <p id="status" role="status"></p>
    <script type="module">
      const tasks = window.schornai.table("tasks");
      const count = document.getElementById("count");
      const status = document.getElementById("status");
      let generation = 0;

      async function refresh() {
        const current = ++generation;
        let total = 0;
        let offset = 0;
        try {
          do {
            const page = await tasks.list({ offset, limit: 100 });
            if (current !== generation) return;
            total += page.rows.length;
            offset = page.nextOffset;
          } while (offset != null);
          count.textContent = "Aufgaben insgesamt: " + total;
        } catch (error) {
          if (current === generation) {
            count.textContent = "Lesen fehlgeschlagen: " + error.code;
          }
        }
      }

      await refresh();
      try {
        const stop = await tasks.subscribe((error) => {
          if (error) {
            ++generation;
            count.textContent = "Vorschau neu laden: " + error.code;
            return;
          }
          refresh();
        });
        window.addEventListener("pagehide", stop, { once: true });
      } catch {
        status.textContent = "Live-Aktualisierung ist nicht verfügbar.";
      }
    </script>
  </body>
</html>
```

Öffne `index.html` in der **Vorschau**. Die App liefert `./schornai-sdk.js` selbst aus. Dieser Pfad ist im Startordner reserviert. Lade dafür keine eigene Datei hoch.

Das Manifest gilt für alle HTML-Dateien direkt in diesem Ordner. Lege Seiten mit unterschiedlichen Zugriffsrechten in getrennten Ordnern ab. Für das SDK braucht jede HTML-Datei ihre eigene Vorschau. Öffne verlinkte HTML-Dateien daher über die Dateiliste. Außerhalb von schorn.ai fehlt einer heruntergeladenen HTML-Datei die Verbindung zur App.

## Freigaben festlegen

Jeder Eintrag in `resources` benennt eine Tabelle, einen Ordner einschließlich seiner Unterordner oder dein eigenes Profil. Für Tabellen und Ordner legst du mit `access` jeweils eine der folgenden Stufen fest. Für [Profildaten](#eigenes-profil-lesen) ist ausschließlich Lesen mit deiner Zustimmung möglich.

| `access` | Lesen und abonnieren | Schreiben, löschen und Transkriptionen starten                                                                                                        |
| -------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"read"` | Erlaubt              | Gesperrt                                                                                                                                              |
| `"ask"`  | Erlaubt              | Du prüfst und bestätigst jeden Vorgang im Dialog über der HTML-Seite.                                                                                 |
| `"auto"` | Erlaubt              | Du gibst das automatische Schreiben beim ersten Schreibversuch für diese Ressource frei. Weitere Änderungen laufen in dieser Vorschau ohne Rückfrage. |

Du brauchst mindestens **Benutzer:in** im Arbeitsplatz der Seite und Leserechte am Ziel. Für Änderungen brauchst du zusätzlich mindestens **Bearbeiter:in** im Arbeitsplatz des Ziels. Bei Tabellen müssen die [Lese- und Schreibregeln](#zeilenzugriff-und-schreibschutz) die Änderung erlauben. Auch mit `"auto"` kannst du keine fehlenden Rechte ersetzen. Liegt das Ziel in einem anderen Arbeitsplatz, fragt die App beim ersten Lesen oder Abonnieren dieser Ressource gesondert nach. Diese Lesefreigabe gilt für die laufende Vorschau und ist von den Schreibfreigaben unabhängig.

Prüfe im Dialog die HTML-Datei, das Ziel und die geplante Änderung. **Einmal erlauben** bestätigt nur den angezeigten Vorgang. **Erlauben** im Dialog **Automatisches Schreiben erlauben?** umfasst auch spätere Änderungen und Löschungen am selben Ziel, bis die Vorschau endet. Mit **Ablehnen** verhinderst du die angefragte Aktion.

Beim Ändern einer Tabellenzeile zeigt die Vorschau für jedes betroffene Feld den bisherigen und den vorgeschlagenen Wert. Bei längeren Zeilen kannst du weitere unveränderte Felder aufklappen. Beim Anlegen siehst du die neuen Werte, beim Löschen die bisherige Zeile. Bei Anhängen siehst du die Dateinamen. Verknüpfungen erscheinen als **Verknüpfte Zeile**, ohne Daten aus anderen Tabellen zu laden.

Ändern sich zwischen Vorschau und Speichern die sichtbaren Zeilenwerte oder die Spalten der Tabelle, lehnt die App die veraltete Freigabe ab. Prüfe den aktuellen Stand und fordere die Änderung erneut an.

![Die Seite möchte die Aufgabe „Angebot prüfen“ als erledigt markieren. Die Zeilenvorschau zeigt den Wechsel von Nein zu Ja.](../../assets/datei-sdk-zeile.png)

Bei Dateien zeigt der Dialog den Pfad und bei Binärdaten den Typ und die Größe.

![Die Seite Aufgaben/index.html bittet um Erlaubnis, die Datei status.txt im Ordner Berichte der Ablage Projekte anzulegen.](../../assets/datei-sdk-freigabe.png)

**Verwende automatische Schreibrechte nur für vertrauenswürdige Seiten.** Wer die HTML-Datei oder eines ihrer Skripte bearbeiten darf, kann ändern, welche Aufrufe die Seite ausführt. Gib nur die benötigten Ordner frei und bewahre die Skripte außerhalb beschreibbarer Datenordner auf. Auch ohne SDK kann die HTML-Vorschau unterstützte Dateien aus ihrem eigenen Startordner und dessen Unterordnern über relative URLs laden.

- Das Manifest ist eine UTF-8-JSON-Datei von höchstens 64 KiB. Verwende `version: 1` und 1 bis 32 Ressourcen. Zusätzliche Felder sind unzulässig.
- Jeder Name beginnt mit einem lateinischen Buchstaben von A bis Z oder a bis z und darf außerdem Ziffern, `_` und `-` enthalten. Die Höchstlänge beträgt 64 Zeichen.
- Gib dieselbe Tabelle nur einmal an. Ordner derselben Ablage dürfen sich nicht überschneiden. Beispielsweise kannst du `Eingang` und `Ausgang` freigeben, aber nicht gleichzeitig `Eingang` und `Eingang/Neu`.
- Die App prüft das Manifest und die aktuellen Berechtigungen bei jedem Aufruf. Ein fehlendes, ungültiges oder nicht lesbares Manifest deaktiviert den SDK-Zugriff. Nach Änderungen öffne die HTML-Vorschau mit **Neu laden** erneut.

## Tabellenzeilen lesen und ändern

`const tasks = window.schornai.table("tasks")` wählt den Namen aus dem Manifest aus. Die folgenden Methoden liefern Promises.

| Aufruf                                        | Ergebnis                                                                                                                                |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `await tasks.list({ offset: 0, limit: 100 })` | `{ columns, rows, nextOffset }`. Standardmäßig und höchstens 100 Zeilen. Solange `nextOffset` vorliegt, verwende es als neues `offset`. |
| `await tasks.get(rowId)`                      | Eine Zeile als `{ id, values }` oder `null`, wenn sie fehlt.                                                                            |
| `await tasks.create(values)`                  | Legt eine Zeile an und liefert `{ id }`. Nicht angegebene Spalten erhalten ihre Standardwerte, soweit vorhanden.                        |
| `await tasks.update(rowId, values)`           | Ändert nur die angegebenen Zellen und liefert `{ id }`. Mit `null` leerst du eine Zelle.                                                |
| `await tasks.delete(rowId)`                   | Löscht die Zeile und liefert `{ id }`. Entferne zuerst eingehende Verknüpfungen.                                                        |
| `await tasks.subscribe(callback)`             | Liefert eine Funktion zum [Beenden des Abonnements](#live-änderungen-abonnieren).                                                       |

Die Schlüssel in `values` sind **Spalten-IDs**. Du findest sie in `columns`. Verwende für ein Kontrollkästchen `true` oder `false`, für ein Datum etwa `"2027-01-15"`, für eine Mehrfachauswahl eine Liste gültiger Optionen und für eine Verknüpfung die ID der Zielzeile.

Um eine Aufgabe als erledigt zu markieren, brauchst du eine Spalte **Erledigt** vom Typ **Kontrollkästchen**. Setze im Manifest für `tasks` den Zugriff auf `"ask"` und lade die Vorschau neu. Übergib der Funktion die `id` der ausgewählten Zeile aus `rows`.

```js
async function markAsDone(rowId) {
  const tasks = window.schornai.table("tasks");
  const { columns } = await tasks.list({ limit: 1 });
  const done = columns.find((column) => column.name === "Erledigt");
  if (done?.type !== "checkbox")
    throw new Error("Kontrollkästchen „Erledigt“ fehlt");
  return tasks.update(rowId, { [done.id]: true });
}
```

Mit **Ablehnen** kannst du den Dialog testen, ohne die Zeile zu ändern. **Einmal erlauben** speichert die Änderung. Wer die Zeile lesen darf, sieht den neuen Wert. Das kann [Automationen](../automation.md#zeilenereignisse) auslösen. Im [SDK-Protokoll](#sdk-protokoll-öffnen) siehst du, wie die Anfrage ausgegangen ist.

[Spaltenregeln und Zeilensperren](../databases.md#gemeinsam-arbeiten) gelten auch im SDK. Das SDK kann Tabellenzeilen bearbeiten, aber keine Datenbanken, Tabellen oder Spalten anlegen oder löschen. Anhänge einer Tabellenzeile kannst du über die Datenbankansicht hoch- oder herunterladen. Eine Verknüpfung zu einer anderen Tabelle erteilt keine Leserechte auf deren Zeilen.

### Zeilenzugriff und Schreibschutz

Die [Zugriffsregeln der Tabelle](../databases.md#den-zeilenzugriff-festlegen) gelten auch im HTML-Dashboard. `tasks.list()` liefert die lesbaren Zeilen und bei konfigurierten Rollenregeln zusätzlich vier Felder mit den Werten `true` oder `false`. Bei älteren Tabellen ohne Einschränkungen können diese Felder fehlen. Das SDK liefert keine Filterdefinitionen.

| Feld              | Bedeutung                                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ownRowsOnly`     | Bei `true` sehen Benutzer:innen und Bearbeiter:innen nur eigene Zeilen.                                                                                 |
| `editorsReadOnly` | Bei `true` dürfen nur Arbeitsplatzadministrator:innen und globale Administrator:innen Zeilen anlegen, ändern oder löschen.                              |
| `canViewAll`      | Das angemeldete Konto darf alle Zeilen lesen. Bei einem Lesefilter ist der Wert für die betroffene Rolle `false`.                                       |
| `canEdit`         | Das Konto darf grundsätzlich schreiben. Ob eine bestimmte Änderung erlaubt ist, hängt auch von den Werten der Zeile, dem Manifest und den Freigaben ab. |

Auch bei `ownRowsOnly: false` und `editorsReadOnly: false` können einzelne Zeilen verborgen oder schreibgeschützt sein. Beim Ändern müssen sowohl die bisherigen als auch die neuen Werte die Lese- und Schreibregeln erfüllen. Beim Anlegen gelten die neuen Werte, beim Löschen die bisherigen.

Bei einer geteilten, schreibgeschützten Tabelle erhält eine Bearbeiterin zum Beispiel `canViewAll: true` und `canEdit: false`. Blende in diesem Fall die Bearbeitungsfunktionen aus. Auch `"auto"` im Manifest hebt den Schreibschutz nicht auf. Umgekehrt darf die Seite bei `"read"` selbst mit `canEdit: true` nur lesen.

Nur bei `ownRowsOnly: true` enthalten die Zeilen in `rows` und das Ergebnis von `tasks.get(rowId)` zusätzlich `isMine`. Der Wert ist `true`, wenn die Zeile dem angemeldeten Konto gehört. Ohne Administrationsrechte erhältst du nur solche Zeilen. Bei einer nicht sichtbaren Zeile liefert `get` wie bei einer fehlenden Zeile `null`.

Nur Administrator:innen erhalten bei fremden Zeilen zusätzlich `ownerName`, sofern der Name verfügbar ist. Für nicht zugeordnete Zeilen gilt `isMine: false`. Die Tabellenabfrage gibt keine Eigentümer-ID zurück. `tasks.create(values)` ordnet die neue Zeile automatisch dem angemeldeten Konto zu. Du kannst diese Zuordnung weder in `values` noch im Manifest setzen.

## Dateien und Ordner verwenden

Ergänze unter `resources` einen Eintrag wie diesen. Das Beispiel zeigt das vollständige Manifest für den Unterordner `Interviews` in der lokalen Beispielablage. Lege den Ordner vorher an. Für deine Ablage verwende die lokale ID aus `/app/documents/{documentRepositoryId}/files` und die zugehörige `workspaceId` aus `platform_repositories_list`.

```json
{
  "version": 1,
  "resources": {
    "clips": {
      "type": "folder",
      "workspaceId": "a1b00000-0000-4000-8000-000000000010",
      "documentRepositoryId": "a1b00000-0000-4000-8000-000000000015",
      "path": "Interviews",
      "access": "ask"
    }
  }
}
```

Mit `const files = window.schornai.files("clips")` beginnen alle Pfade im Ordner `Interviews`. Den Ablagestamm wählst du im Manifest mit `"path": ""`. Verwende in Methoden relative Pfade wie `Januar/Termin.mp3` ohne führenden Schrägstrich, `.` oder `..`. Übernimm Dateinamen aus `list()` unverändert. Der vollständige Pfad darf höchstens 1.024 Zeichen lang sein.

| Aufruf                                                                 | Ergebnis                                                                                                                                      |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `await files.list()` oder `await files.list("Januar")`                 | Direkte Einträge mit `name`, relativem `path` und `file: true` bzw. `folder: true`. Dateien enthalten auch `size`, `type` und `updatedAtISO`. |
| `await files.read(path)`                                               | Original als UTF-8-Text, bei HTML also der Quelltext.                                                                                         |
| `await files.read(path, "base64")`                                     | Original als Base64-Zeichenkette.                                                                                                             |
| `await files.mkdir(path)`                                              | Legt einen Unterordner an. Der übergeordnete Ordner muss existieren.                                                                          |
| `await files.create(path, { text })`                                   | Erstellt eine neue Text- oder Codedatei. Ein vorhandener Eintrag bleibt erhalten.                                                             |
| `await files.update(path, { text, expectedText })`                     | Speichert den vollständigen neuen Text. `expectedText` ist der zuvor gelesene Originaltext.                                                   |
| `await files.create(path, { base64, mimeType })`                       | Legt eine Binärdatei an. Übergib reines Base64 ohne Daten-URL. `mimeType` ist optional.                                                       |
| `await files.update(path, { base64, mimeType, expectedUpdatedAtISO })` | Ersetzt eine Binärdatei. Verwende den Zeitstempel `updatedAtISO` aus `list()` für die Konfliktprüfung.                                        |
| `await files.delete(path)`                                             | Verschiebt eine Datei in den [Papierkorb](files.md#dateien-aus-dem-papierkorb-zurückholen) oder entfernt einen leeren Unterordner.            |
| `await files.subscribe(callback)`                                      | Liefert eine Funktion zum Beenden des Abonnements.                                                                                            |

Verwende `text` auch für [UTF-8-Textdateien mit unbekannter oder fehlender Endung](files.md#neue-datei-und-text-bearbeiten), etwa `termine.ics` oder `LICENSE`. Für Binärdateien verwende `base64`.

Anlegen, Ändern und Löschen liefern `{ path }`. Enthält die Antwort zusätzlich `indexQueued: false`, ist die Datei gespeichert. Starte die fehlende Verarbeitung in der Dateiansicht mit **Erneut verarbeiten**. Bei einem Konflikt lies den aktuellen Stand erneut und prüfe deine Änderung. Das SDK darf `schornai-manifest.json` weder schreiben noch löschen.

So ergänzt du eine vorhandene Textdatei im freigegebenen Ordner.

```js
const files = window.schornai.files("clips");
const path = "notizen.txt";
const expectedText = await files.read(path);
await files.update(path, {
  expectedText,
  text: expectedText + "\nInterview geprüft.",
});
```

`read()` unterstützt Dateien bis 1 MiB. Der gesamte JSON-Aufruf darf höchstens 512 KiB umfassen, einschließlich Pfad, neuem Text und bisherigem Text. Eine Base64-Zeichenkette darf höchstens 491.520 Zeichen enthalten. Das entspricht bis zu 360 KiB Binärdaten. Größere Aufnahmen kannst du direkt [in die Ablage hochladen](files.md).

## Transkription starten und lesen

Lege eine unterstützte Audio- oder Videodatei, etwa `Termin.mp3`, im freigegebenen Ordner ab. Die Ablage benötigt einen [zugeordneten Transkriptor](edit.md#funktionen-ändern) mit einsatzbereitem Modell. Ein passender Dienst muss die Aufgabe verarbeiten können. Bei einem externen Modell erhält der Anbieter die Aufnahme.

```js
const files = window.schornai.files("clips");
const { status } = await files.transcribe("Termin.mp3");
if (status === "unsupported") throw new Error("Transkriptor prüfen");
```

`transcribe(path)` ist ein Schreibvorgang. `queued` bedeutet, dass die App die Aufgabe eingereiht hat. `alreadyQueued` zeigt eine bereits wartende oder laufende Verarbeitung an. Bei `unsupported` konnte die App keine passende Aufgabe erstellen. Das Anlegen einer Mediendatei über das SDK startet die Transkription nicht automatisch. Eine erneute Transkription kann vorhandene Korrekturen ersetzen.

Lies das Ergebnis bei einer Änderung des Ordners erneut mit `await files.transcript("Termin.mp3")`. Dafür reicht `"read"`. Ohne gespeichertes Transkript erhältst du `null`, sonst `{ text, segments }`. Der Text berücksichtigt manuelle Korrekturen. Die Abschnitte enthalten unter anderem `timeStart`, `timeEnd` und `words`. Die HTML-Vorschau hat keinen Zugriff auf das Mikrofon.

## Live-Änderungen abonnieren

```js
const files = window.schornai.files("clips");
const count = document.getElementById("count");
async function showFiles(error) {
  if (error) {
    count.textContent = "Abonnement beendet: " + error.code;
    return;
  }
  try {
    const entries = await files.list();
    count.textContent = String(entries.length);
  } catch (error) {
    count.textContent = "Lesen fehlgeschlagen: " + error.code;
  }
}
await showFiles();
const stop = await files.subscribe(showFiles);
window.addEventListener("pagehide", stop, { once: true });
```

Bei einer Änderung ruft das SDK die Funktion **ohne Argumente** auf. Lies den aktuellen Stand erneut. Lade den aktuellen Stand auch beim ersten Öffnen.

- Die Vorschau empfängt über den Realtime-Dienst eine Benachrichtigung, wenn sich der für dein Konto sichtbare Stand der freigegebenen Tabelle ändert. Verborgene Zeilen und reine Zeilensperren lösen keine Benachrichtigung aus. Bei einer Unterbrechung bleibt die Seite ausgeblendet, bis der Dienst den aktuellen Stand erneut bestätigt hat.
- Bei Ordnern betrifft die Benachrichtigung den ausgewählten Ordner und seine Unterordner. Eine Datei kann mehrere Meldungen auslösen, etwa beim Anlegen und nach der Verarbeitung.
- Auch beim Verbinden, beim Wiederverbinden und nach der automatischen Sitzungserneuerung kann die Funktion laufen. Plane daher wiederholte Abrufe ein. Rufe `stop()` auf, sobald die Seite die Daten nicht mehr benötigt.
- Endet ein laufendes Abonnement wegen eines Fehlers oder weil die SDK-Sitzung abgelaufen ist, erhält die Funktion ein letztes Mal ein `Error`-Objekt mit `code`.

Wenn sich bereits gelesene Tabellendaten ändern, blendet die Vorschau die Seite aus, bis dein Abonnement die aktuellen Daten erneut gelesen hat. Ohne Abonnement schließt die Vorschau die Seite sofort. Mit Abonnement hat die Seite zehn Sekunden Zeit, die aktuellen Daten abzurufen. Danach schließt die Vorschau die Seite, falls der Abruf noch aussteht. Öffne sie dann erneut.

## Automatische Sitzungserneuerung

Solange deine Anmeldung gültig bleibt, erneuert schorn.ai die SDK-Sitzung im Hintergrund, ohne die HTML-Seite neu zu laden. Eingaben und ausgewählte Filter bleiben dabei erhalten.

Die App prüft vor Ablauf der Sitzung die HTML-Datei, das Manifest und die aktuellen Rechte für die laufenden Abonnements. Nach erfolgreicher Erneuerung erhalten Ordnerabonnements einen Hinweis zum erneuten Lesen. Tabellenabonnements melden nur Änderungen am sichtbaren Stand. Du brauchst dafür weder einen eigenen Timer noch einen weiteren Aufruf von `subscribe()`.

Freigaben für automatisches Schreiben, das Lesen in einem anderen Arbeitsplatz und einzelne Profilfelder gelten weiterhin nur für diese geöffnete Vorschau. Bei `"ask"` bestätigst du auch nach der Erneuerung jede Änderung einzeln. Die App prüft deine Rechte weiterhin bei jedem Aufruf.

Bring den Tab nach einer kurzen Netzunterbrechung wieder in den Vordergrund. Die App versucht bei Bedarf erneut, die Sitzung zu verlängern. Sie wiederholt dabei keine Schreibvorgänge. Für pausierte Tabs hält der Server die nötigen Angaben bis zu einer Stunde über den Ablauf der SDK-Sitzung hinaus bereit.

Verlierst du den Zugriff auf einen abonnierten Ordner oder eine noch nicht gelesene Tabelle, endet das betreffende Abonnement. Bei einem Zugriffsfehler für eine bereits gelesene Tabelle blendet die App die Vorschau zunächst aus. Bestätigt die erneute Prüfung, dass sich deine Berechtigungen geändert haben oder der Zugriff entzogen wurde, schließt sich die gesamte Vorschau. Damit enden auch die übrigen Abonnements.

Wähle **Neu laden**, wenn sich die HTML-Datei oder das Manifest geändert hat oder die Sitzung nach einer längeren Pause abgelaufen ist. Auch nach einer neuen Anmeldung oder einem Neustart des Webservers musst du die Vorschau erneut öffnen. Dabei beginnen eine neue Sitzung und ein neues Protokoll. Die Seite muss Freigaben erneut einholen.

Die Vorschauadresse für relative Pfade wie `./logo.svg` oder `./app.js` gilt unabhängig vom SDK höchstens 15 Minuten. Bereits geladene Skripte laufen weiter. Muss die Seite später eine Datei über diese Adresse nachladen, verwende ebenfalls **Neu laden**. Für Dateien, die sich regelmäßig ändern, kannst du [`files.read()`](#dateien-und-ordner-verwenden) mit einer passenden Ordnerfreigabe verwenden.

## Eigenes Profil lesen

Eine Seite kann dich mit deinem Vornamen begrüßen. Füge dafür einmalig eine Ressource vom Typ `user` in das Manifest ein. Das folgende vollständige Beispiel fragt nur nach dem Vornamen.

```json
{
  "version": 1,
  "resources": {
    "me": {
      "type": "user",
      "access": "read",
      "fields": ["firstName"]
    }
  }
}
```

Beim ersten Abruf zeigt der Dialog **Profildaten freigeben?** die angeforderten Felder an. Deine Zustimmung gilt für diese Vorschau. Lehnst du ab, erhält die Seite keine Profilwerte. Das folgende Beispiel zeigt in diesem Fall eine neutrale Überschrift.

```js
const heading = document.querySelector("h1");
try {
  const { firstName } = await window.schornai.user("me").get();
  heading.textContent = firstName ? "Hallo " + firstName : "Willkommen";
} catch {
  heading.textContent = "Willkommen";
}
```

Pro Manifest ist höchstens ein Eintrag vom Typ `user` erlaubt. `fields` enthält mindestens einen der Werte `id`, `name`, `firstName`, `lastName` und `email`, jeden höchstens einmal. Die Antwort enthält nur die gewählten Felder, jeweils als Zeichenkette oder `null`. Fehlt der Anzeigename, liefert `name` den Wert `null`. Die E-Mail-Adresse ist ausschließlich über `email` verfügbar. Du kannst im SDK keine andere Person auswählen, Profildaten ändern oder Profiländerungen abonnieren.

## SDK-Protokoll öffnen

Wähle in der HTML-Vorschau das Listensymbol **SDK-Protokoll** neben **Neu laden**. Das Protokoll zeigt die letzten 100 Ereignisse dieser Vorschau, die neuesten zuerst. Beim Neuladen beginnt ein neues Protokoll.

### Eine Tabellenänderung prüfen

Neben `table.update` stehen die Namen von Datenbank und Tabelle, darunter die betroffenen Spalten. Klappe den Eintrag auf, um die Zeile wie im Freigabedialog zu prüfen. Bei der Aufgabe **Angebot prüfen** zeigt **Erledigt** den Wechsel von **Nein** zu **Ja**.

- **Vorgeschlagene Änderung** zeigt bei **Angefragt** und **Freigegeben**, was die Seite tun möchte. Bei **Abgelehnt** oder **Fehlgeschlagen** bleibt der Vorschlag sichtbar. Prüfe bei einem Fehler den aktuellen Tabellenstand, bevor du es erneut versuchst.
- **Gespeicherte Änderung** erscheint bei **Erfolgreich**. Auch spätere automatische Änderungen nach einer einmaligen Freigabe mit `"auto"` kannst du hier prüfen.

![Das SDK-Protokoll zeigt die gespeicherte Änderung für „Angebot prüfen“ in der Tabelle „Aufgaben“.](../../assets/datei-sdk-protokoll.png)

Die Zeilenvorschau zeigt den Stand zum Zeitpunkt des Aufrufs. Beim Anlegen siehst du die neuen Werte, beim Löschen die bisherige Zeile. Beim Ändern kannst du über **Weitere Felder** zusätzliche unveränderte Werte einblenden.

Die Zeilenvorschau bleibt im Protokoll des geöffneten Tabs. Weder die HTML-Seite noch die Serverkonsole erhalten diese Ansicht. Die App legt dafür keinen Protokolleintrag in der Datenbank an. Den [Änderungsverlauf der Tabelle](../databases.md#eine-änderung-rückgängig-machen) siehst du ab **Bearbeiter:in** im Rahmen deiner Leseregel. Bei gefiltertem oder gesperrtem Lesezugriff brauchst du dafür Administrationsrechte.

### Aufrufe zuordnen

Alle Ereignisse eines Aufrufs tragen dieselbe **Anfrage-ID**. Bei Tabelleneinträgen findest du die Felder **Anfrage-ID** und **Name im Manifest** (etwa `tasks`) unter **Technische Details**. Die **Dauer** in Millisekunden schließt die Wartezeit auf deine Zustimmung ein. Je nach Aufruf siehst du außerdem das **Manifestrecht** (`read`, `ask` oder `auto`) und bei einem Fehler den [Fehlercode](#wenn-ein-aufruf-fehlschlägt).

| Vorgang           | Was du in den Details prüfen kannst                                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `table.list`      | Spaltennamen, übersprungene Zeilen (`offset`), Seitengröße (`limit`), Anzahl gelesener Zeilen und Startwert der nächsten Seite            |
| Datei oder Ordner | Freigegebener Ordner, relativer Pfad, Format, Dateityp, Größe in Bytes, Anzahl der Einträge und ob die App die Indexierung eingeplant hat |
| Transkription     | Verarbeitungsstatus oder Anzahl der Transkriptsegmente                                                                                    |
| Profil            | Namen der angeforderten Felder                                                                                                            |
| `session.renew`   | Status der automatischen Sitzungserneuerung und Anzahl der aktiven Abonnements                                                            |

Bei mehreren Seiten siehst du für jede Seite einen eigenen Aufruf von `table.list`. Bei Lesezugriffen protokolliert die App keine Zeileninhalte. **Abonniert** neben `table.subscribe` kennzeichnet ein gestartetes Abonnement. **Aktualisierung** signalisiert, dass die App einen Hinweis zum erneuten Lesen geschickt hat.

Die App führt `session.renew` automatisch aus. **Erfolgreich** bedeutet, dass die SDK-Sitzung weiterläuft. Die Anzahl zeigt, wie viele Abonnements zu Beginn des Aufrufs aktiv waren. Bei **Abgelaufen** öffne die Vorschau erneut.

In der Serverkonsole findest du unter `schornai-sdk` dieselbe Anfrage-ID, den Vorgang, die Bearbeitungsdauer auf dem Server und technische IDs für Datenbank, Tabelle, Zeile oder Spalten. Die Konsole lässt Zellwerte sowie Datei- und Ordnerpfade aus. Bei `session.renew` steht das Ergebnis unter `outcome`, etwa `renewed` oder `SESSION_EXPIRED`. Unter `details.count` steht die Anzahl der aktiven Abonnements. Beide Protokolle lassen Dateiinhalte, Anmeldedaten und Profilwerte aus.

## Wenn ein Aufruf fehlschlägt

Fange abgelehnte Promises mit `try` und `catch` ab. Lies den Fehlercode aus `error.code`. Prüfe vor einem erneuten Schreibversuch den tatsächlichen Stand, besonders nach einer Zeitüberschreitung.

| Code              | Was du prüfen kannst                                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `DENIED`          | Prüfe Ressourcenname, Zugriffsstufe und Gültigkeit der Vorschau. Auch eine abgelehnte Freigabe führt zu diesem Fehler.             |
| `INVALID_REQUEST` | Prüfe Parameter, Pfad, IDs und Größenlimits.                                                                                       |
| `SESSION_EXPIRED` | Prüfe deine Anmeldung und die [Sitzungserneuerung](#automatische-sitzungserneuerung). Öffne die Vorschau mit **Neu laden** erneut. |
| `TIMEOUT`         | Nach zwei Minuten ohne Antwort endet der Aufruf. Prüfe die Verbindung und ob ein Dialog noch offen ist.                            |
| `BUSY`            | Pro Vorschau können höchstens 32 Aufrufe einschließlich laufender Abonnements offen sein. Beende ungenutzte Abonnements.           |
| `FAILED`          | Prüfe Zugriffsrechte, Dateistand, Zeilensperren und die benötigten Dienste.                                                        |

## Zugehörige MCP-Werkzeuge

[Plattform-MCP](../../agent/edit/plattformzugriff.md) verwendet die eigenen Rechte des Aufrufers und seine konfigurierte Zugriffsstufe. Das Manifest begrenzt die HTML-Seite. Es erteilt Agenten und externen MCP-Clients keine Rechte. Für die folgenden Werkzeuge brauchst du die genannte Mindeststufe und die passende Rolle im Zielarbeitsplatz.

| Werkzeuge                                                                                           | Mindeststufe | Zweck und Grenzen                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `platform_profile_get`                                                                              | `user`       | Eigenes Profil und Anmeldemethode lesen. Der Aufruf bezieht sich auf das Konto des MCP-Clients oder der Person im Chat.                                                                    |
| `platform_databases_list`, `platform_database_read`, `platform_database_rows`                       | `user`       | Datenbank-, Tabellen- und Spalten-IDs ermitteln und mit Leserechten bis zu 100 Zeilen pro Seite lesen.                                                                                     |
| `platform_database_row_add`, `platform_database_row_update`, `platform_database_row_delete`         | `editor`     | Mit Bearbeitungsrechten eigene oder freigegebene Zeilen anlegen, ändern oder löschen. Sperren und Verknüpfungen gelten auch hier.                                                          |
| `platform_database_table_row_access`                                                                | `workspace`  | Mit Administrationsrechten im Arbeitsplatz der Datenbank die drei Regeln in `rowAccess` festlegen. Das HTML-SDK kann die Regeln nicht ändern.                                              |
| `platform_repositories_list`, `platform_files_list`, `platform_file_download`, `platform_file_read` | `user`       | Zugängliche Ablagen, Arbeitsplatz-IDs und Dateien auflisten, Original über einen kurzlebigen Link laden, Text oder Transkript lesen.                                                       |
| `platform_folder_create`, `platform_file_write`, `platform_file_upload`, `platform_file_delete`     | `editor`     | Mit Schreibrechten Ordner anlegen, HTML, Manifest und andere Texte speichern, neue Dateien hochladen oder Einträge löschen. Beachte die [Dateigrenzen](files.md#zugehörige-mcp-werkzeuge). |
| `platform_file_process`, `platform_transcription_segment_update`                                    | `editor`     | Mit Schreibrechten eine Verarbeitung starten oder einen Abschnitt mit Konfliktprüfung korrigieren. Für die Transkription muss die Ablage einen Transkriptor verwenden.                     |

Die interaktive Vorschau, ihre Freigabedialoge und das SDK-Protokoll mit den Zeilenvorschauen gehören zur persönlichen Browsersitzung. Ein Werkzeug kann die Vorschau weder öffnen noch ihre Sitzung erneuern, Freigaben bestätigen oder das Protokoll auslesen. Die Live-Abonnements sind an die Vorschau gebunden. Externe MCP-Clients können den aktuellen Stand erneut lesen.
