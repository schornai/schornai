---
title: "Dateien hochladen, öffnen und organisieren"
description: "Dateien in Ablagen, Chats und Transkriptionen verwalten und gespeicherte Versionen von Ablagedateien vergleichen oder wiederherstellen."
lang: de
meta:
  app_urls: ["/app/documents/[documentRepositoryId]/files/[[...path]]"]
  required_role: "Benutzer:in (user) zum Lesen. Bearbeiter:in (editor) oder höher für Änderungen an Ablagedateien, Versionsverlauf, Vergleich und Papierkorb."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Zugriff auf die Ablage. Für Uploads, Änderungen, Versionsverlauf und Papierkorb brauchst du Schreibrechte, für den Vergleich zwei gespeicherte Stände derselben Datei."
  status: "verfügbar"
  last_verified: "2026-12-24"
  source_files:
    [
      "apps/realtime/src/processFile/readFileContent.ts",
      "apps/web/app/_components/StorageView.tsx",
      "apps/web/app/_components/StorageViewOptionsDropdown.tsx",
      "apps/web/app/_components/StorageViewTable.tsx",
      "apps/web/app/_components/StorageViewTiles.tsx",
      "apps/web/app/_components/StorageViewColumns.tsx",
      "apps/web/app/_components/StorageFileActions.tsx",
      "apps/web/app/_components/StorageDialogRemove.tsx",
      "apps/web/app/_components/StorageHistoryDialog.tsx",
      "apps/web/app/_components/StorageVersionDiff.tsx",
      "apps/web/app/_components/useVersionDiffEditor.ts",
      "apps/web/app/_actions/storageHistory.ts",
      "apps/web/app/_actions/storageCompareVersions.ts",
      "apps/web/app/_actions/storageRestore.ts",
      "apps/web/app/_components/StorageActionMenu.tsx",
      "apps/web/app/_components/StorageObjectActions.tsx",
      "apps/web/app/_components/StorageFilePreview.tsx",
      "apps/web/app/_components/useFileViewPreferences.ts",
      "apps/web/app/_components/StorageHtmlFrame.tsx",
      "apps/web/app/_components/StorageHtmlSdkApproval.tsx",
      "apps/web/app/_components/StorageHtmlSdkLog.tsx",
      "apps/web/app/_components/StorageHtmlSdkRow.tsx",
      "apps/web/lib/htmlSdk/log.ts",
      "apps/web/lib/htmlSdk/profile.ts",
      "apps/web/lib/htmlSdk/dispatch.ts",
      "apps/web/lib/htmlSdk/manifest.ts",
      "apps/web/lib/htmlSdk/renewal.ts",
      "apps/web/lib/htmlSdk/useHtmlSdk.ts",
      "apps/web/app/_actions/storageHtmlPreview.ts",
      "apps/web/app/api/storage-file/preview/[id]/[...path]/route.ts",
      "apps/web/lib/htmlPreview.ts",
      "apps/web/lib/htmlPreviewLink.ts",
      "packages/realtime/src/tools/documentLink.ts",
      "packages/utils/src/appPaths.ts",
      "apps/web/lib/storageOriginalResponse.ts",
      "packages/database/src/storage/getOriginalFileSource.ts",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/files/_components/File.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/files/_components/Folder.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/files/_components/HtmlPreviewRedirect.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/files/[[...path]]/page.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/TabsDocumentRepository.tsx",
      "apps/web/app/_components/StorageBreadcrumbs.tsx",
      "apps/web/app/_models/getRepositoryHtmlPreview.ts",
      "apps/web/app/_models/loadStorageFile.ts",
      "apps/web/lib/storageViewQuery.ts",
      "apps/web/lib/fileEditor.ts",
      "apps/web/app/_components/useStorageFileDraft.ts",
      "apps/web/app/_components/StorageMediaPreview.tsx",
      "apps/web/app/_components/transcription/StorageFilePreviewTranscription.tsx",
      "packages/utils/src/getFileTypeLabel.ts",
      "packages/database/src/storage/_utils/textSource.ts",
      "packages/database/src/storage/getDocumentContent.ts",
      "apps/realtime/src/processFile/worker.ts",
      "apps/web/app/_components/StorageFileEditor.tsx",
      "apps/web/app/_components/StorageDialogCreateTextFile.tsx",
      "apps/web/app/_actions/storageCreateTextFile.ts",
      "packages/database/src/storage/createTextFile.ts",
      "apps/web/app/_actions/storageUpdateFileText.ts",
      "apps/web/app/_components/StorageFilePreviewMarkdown.tsx",
      "apps/web/lib/storageDownloadResponse.ts",
      "apps/web/lib/authorizeStorageMutation.ts",
      "apps/web/app/_actions/storageQueueProcessFiles.ts",
      "apps/web/app/_actions/storageUpdateTranscriptionSegment.ts",
      "apps/web/app/_actions/storageRemove.ts",
      "apps/web/app/_actions/storageFileAction.ts",
      "apps/web/lib/storageFileOperations.ts",
      "apps/web/app/_components/StoragePickerDialog.tsx",
      "packages/realtime/src/documents/storage/transferStorageFile.ts",
      "packages/database/src/storage/remove.ts",
      "packages/database/src/storage/listStorageHistory.ts",
      "packages/database/src/storage/compareStorageVersions.ts",
      "packages/realtime/src/documents/storage/restoreStorageHistory.ts",
      "packages/realtime/src/platform/storageTools.ts",
      "packages/database/src/storage/updateFileText.ts",
      "packages/database/src/storage/recoverFileText.ts",
      "packages/database/src/storage/getFileTextBackup.ts",
      "packages/realtime/src/documents/storage/writeStorageFileText.ts",
    ]
---

# Dateien hochladen, öffnen und organisieren

Im Reiter **Dateien** siehst du den Inhalt einer Dokumentenablage. Dieselbe Dateiansicht wird auch für [Chats](../../agent/chat/dateien.md) und [Transkriptionsaktivitäten](../transcribe/files.md) verwendet. Dort gelten die Rechte der jeweiligen Aktivität.

![Dateiansicht mit Ordnernavigation, Suche und Dateistatus](../../assets/dateien.png)

## Dateien hochladen

1. Öffne den Zielordner.
2. Ziehe Dateien in die Dateiansicht oder wähle **Optionen → Datei hochladen**. Ein leerer Ordner bietet **Datei hochladen** auch direkt an.
3. Wähle eine oder mehrere Dateien.
4. Warte zunächst auf den Upload und anschließend auf die Verarbeitung.
5. Öffne eine Datei und kontrolliere, ob ihr Inhalt lesbar ist.

In einer gemeinsamen Ablage benötigst du für Änderungen mindestens die Bearbeiterrolle. Das gilt auch für erneute Dateiverarbeitung und das Bearbeiten von Transkriptsegmenten.

## Status unterscheiden

| Anzeige                                    | Bedeutung und nächster Schritt                                                                              |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| **Datei wird hochgeladen** mit Prozentwert | Die Originaldatei wird übertragen. Warte bis zum Abschluss.                                                 |
| **Datei wird verarbeitet…**                | Inhalt wird extrahiert oder ein Medium transkribiert.                                                       |
| **Noch nicht verarbeitet**                 | Wähle **Erneut verarbeiten** im Dateimenü. Bei Audio und Video zuerst den zugeordneten Transkriptor prüfen. |
| **Fehler**                                 | Upload oder Verarbeitung ist fehlgeschlagen. Siehe [Fehlerbehebung](../../hilfe/fehlerbehebung.md).         |

## Ordner und Darstellung

Über **Optionen → Neu → Neuer Ordner** legst du einen Ordner mit Namen an. Mit der Brotkrumennavigation, beginnend bei **Hauptverzeichnis**, wechselst du in übergeordnete Ordner.

**In diesem Ordner suchen…** filtert die angezeigten Einträge. Für Text _innerhalb_ der Dateien und über die gesamte Ablage hinweg verwendest du die [Volltextsuche](search.md).

![Optionen für Ansicht, Sortierung, Gruppierung, den aktuellen Ordner und den Papierkorb](../../assets/datei-optionen.png)

Unter **Optionen** wählst du Spalten, Tabelle oder kleine, mittlere beziehungsweise große Kacheln. In der Spaltenansicht wählst du eine Datei aus und klickst auf **Öffnen**. Sortierung ist nach Name, Größe, Erstellungs- und Änderungsdatum möglich. Gruppieren kannst du unter anderem nach Anfangsbuchstaben, Dateityp oder Datum. **Ansicht speichern** merkt sich deine Auswahl für diese Ansicht.

Ein Rechtsklick auf eine freie Fläche der Dateiansicht öffnet dieselben Aktionen wie **Optionen**. Die Ordneraktionen beziehen sich auf den aktuell geöffneten Ordner, auch in der Spaltenansicht.

## Vorschau und Dateitypen

Die Reiter über der geöffneten Datei richten sich nach dem Dateityp. Rechts in derselben Leiste findest du den Dateipfad, **Vollbild** und je nach Ansicht **Neu laden**. Klicke im Pfad auf einen Ordnernamen, um seine Dateiliste zu öffnen. Bei wenig Platz steht das Ordnersymbol für **Hauptverzeichnis** und die Reiter zeigen nur ihre Symbole. **Vollbild** nutzt die ganze Seite im aktuellen Browser-Tab. Mit **Vollbild beenden** kehrst du zur normalen Ansicht zurück.

Um einen **Reiter zu teilen**, wähle ihn aus und kopiere die Adresse aus dem Browser. Wer den Link öffnet, sieht denselben Reiter, sofern die eigenen Rechte dafür ausreichen. Für den **Versionsverlauf** enthält die Adresse zum Beispiel `?view=history` oder bei aktiver Spaltenansicht `?view=columns&tab=history`. Der Link erteilt keine zusätzlichen Rechte und enthält weder ungespeicherte Änderungen noch die Auswahl der verglichenen Versionen. Ist der Reiter nicht verfügbar, öffnet sich die Standardansicht der Datei. Mit **Zurück** und **Vorwärts** im Browser wechselst du auch zwischen den besuchten Reitern.

Auf breiten Bildschirmen kannst du Texte in zwei Breiten anzeigen. **Lesebreite** zeigt den Text auf einem zentrierten Blatt mit Seitenrändern und abgesetztem Hintergrund. Mit **Volle Breite** nutzt du wieder die gesamte Fläche. Dein Browser merkt sich die letzte Auswahl für alle Dateien in Ablagen, Chats und Transkriptionen. Sie gilt für die formatierte Markdown-Vorschau, **Quelltext** und **Text für KI**, auch im Vollbild. HTML-Seiten, Bilder und Medien behalten ihre volle Fläche.

| Datei                                              | Was du siehst                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Text und Code, etwa `.txt`, `.js` oder `.json`     | **Quelltext** öffnet das Original. **Text für KI** zeigt den Text, den die KI liest.                                                                                                                                                                                                                   |
| Markdown, etwa `.md`                               | **Vorschau** zeigt den formatierten Text. Unter **Quelltext** siehst du die Markdown-Zeichen.                                                                                                                                                                                                          |
| HTML in Dokumentenablagen                          | **Vorschau** öffnet die Seite. **Quelltext** enthält das HTML und **Text für KI** den extrahierten Text.                                                                                                                                                                                               |
| PDF, Office-Dokumente, Tabellen und Präsentationen | **Text für KI** zeigt den extrahierten Text mit den Markdown-Zeichen. Zum Prüfen des Seitenlayouts oder einzelner Tabellenwerte lade das Original herunter. Bei CSV kannst du zusätzlich den **Quelltext** öffnen.                                                                                     |
| Bilder                                             | **Vorschau** zeigt das Bild, sofern der Browser das Format unterstützt. **Text für KI** zeigt den von Apache Tika erkannten Text, falls vorhanden. Bei SVG gibt es zusätzlich **Quelltext**.                                                                                                           |
| Audio und Video                                    | **Vorschau** spielt die Aufnahme ab. Bei reinen Audiodateien, auch WebM-Aufnahmen ohne Bild, erscheint während der Wiedergabe ein Frequenzspektrum, sofern der Browser es unterstützt. Unter **Transkription** kannst du [einzelne Abschnitte prüfen und korrigieren](../transcribe/transkription.md). |

**Text für KI** ist schreibgeschützt. Bei HTML, XHTML, CSV, SVG und anderen Formaten mit Textextraktion kann dieser Inhalt vom Original abweichen. Warte gegebenenfalls das Ende der Verarbeitung ab und wähle **Neu laden**. Für eine Transkription brauchst du einen zugeordneten Transkriptor. Fehlt bei einer unbekannten Dateiendung der Reiter **Quelltext**, prüfe die [Voraussetzungen für Textdateien](#neue-datei-und-text-bearbeiten).

### HTML-Seiten und Startdateien

Öffne in der Dokumentenablage eine `.html`- oder `.htm`-Datei. Die **Vorschau** zeigt die Seite in einem isolierten Rahmen und führt ihr JavaScript aus. In Chat- und Transkriptionsdateien kannst du den HTML-Quelltext und den extrahierten Text lesen. Dort wird die Seite nicht ausgeführt.

Bei aktivierter [HTML-Vorschau für Ordner](edit.md#html-vorschau-für-ordner-einrichten) leitet die App direkt zur ersten passenden Startdatei weiter. Die Reihenfolge und die Groß- und Kleinschreibung der Namen zählen. Jeder Ordner einschließlich des Hauptverzeichnisses wird für sich geprüft. Ohne Treffer öffnet sich die Dateiliste.

- **Zur Dateiliste** gelangst du über den Ordnernamen oder **Hauptverzeichnis** rechts in der Reiterleiste. Für einen direkten Link zur Liste hängst du `?preview=off` an die Ordneradresse, etwa `/app/documents/ID/files/Berichte?preview=off`. Auch eine ausdrücklich gewählte Ansicht wie `?view=columns` öffnet die Liste.
- **Zur Startdatei** gelangst du über **Vorschau** links neben **Dateien**. In der Dateiliste führt dieser Reiter zur Startdatei des aktuellen Ordners. Unter **Info** und **Volltextsuche** bezieht er sich auf das Hauptverzeichnis.

![Die Vorschau von index.html zeigt eine Aufgabenübersicht mit zwölf Aufgaben, davon fünf erledigt.](../../assets/datei-html-vorschau.png)

Lege die benötigten Dateien im Ordner der HTML-Datei oder in dessen Unterordnern ab. Verwende relative Pfade für verlinkte HTML-Seiten, Skripte, Stylesheets, Bilder, Schriftarten und Medien. So kann `index.html` etwa `./style.css` und `./scripts/app.js` laden. Die Vorschau blockiert externe Skripte, Stylesheets und Bilder, direkte Dateiabrufe außerhalb des Startordners, Formularübermittlungen, Pop-ups und die Steuerung der App.

Solange du angemeldet bleibst, [erneuert die App den SDK-Zugriff automatisch](sdk.md#automatische-sitzungserneuerung). Die Seite bleibt geöffnet und die Live-Abonnements laufen weiter. Die Adresse zum Nachladen von Dateien über relative Pfade gilt höchstens 15 Minuten. Kann die Seite etwa ein Bild nicht mehr nachladen oder hast du die HTML-Datei oder das Manifest geändert, öffne die Vorschau über **Neu laden** in der Reiterleiste erneut.

### Daten für eine HTML-Seite freigeben

Über das [schorn.ai SDK](sdk.md) kann eine Seite Dateien aus ausgewählten Ordnern und Zeilen aus ausgewählten Tabellen lesen und bearbeiten, Live-Änderungen abonnieren und Transkriptionen starten oder lesen. Die App liefert das Skript `./schornai-sdk.js` selbst aus. In `schornai-manifest.json` neben der HTML-Datei legst du für jedes Ziel fest, ob die Seite nur lesen, vor jeder Änderung fragen oder nach einmaliger Freigabe automatisch schreiben darf. Die [Anleitung für eine eigene Seite](sdk.md#eine-eigene-seite-anlegen) enthält HTML und Manifest zum Kopieren.

Die Seite arbeitet mit deinen aktuellen Rechten. Prüfe bei einer Rückfrage das Ziel und die Änderung im Dialog über der Vorschau. **Einmal erlauben** gilt für den gezeigten Vorgang. **Automatisches Schreiben erlauben?** umfasst nach der Freigabe auch weitere Änderungen und Löschungen am selben Ziel, bis du die Vorschau schließt oder neu lädst. Mit **Ablehnen** verhinderst du die angefragte Aktion.

Eine Seite kann dich außerdem um die Freigabe [einzelner Profilfelder](sdk.md#eigenes-profil-lesen) bitten.

Öffne das [SDK-Protokoll](sdk.md#sdk-protokoll-öffnen) neben **Neu laden**, um die letzten 100 Ereignisse der aktuellen Vorschau zu prüfen. Bei Tabellen siehst du die Namen von Datenbank, Tabelle und betroffenen Spalten. Klappe einen Eintrag für `table.update` auf, um die bisherigen und neuen Werte der Zeile zu vergleichen. Auch automatische Änderungen erscheinen hier. Der Status **Erfolgreich** bestätigt, dass die App die Änderung gespeichert hat.

### Links aus einem Dashboard öffnen

Für einen Verweis auf eine Dokumentenablage, einen Ordner, eine Datei, eine Datenbank oder eine Tabelle derselben Installation verwende den Pfad aus `appUrl`. Ein Beispiel für eine Tabelle ist `/app/databases/{databaseId}?table={tableId}`. Bei älteren Dashboards mit `/app/databases/{databaseId}/{tableId}` erkennt die Vorschau beide IDs und zeigt den korrigierten Link an. Der gespeicherte HTML-Quelltext bleibt unverändert.

Klicke in der Vorschau auf den Link und prüfe den Zielpfad im Dialog der App. Mit **In neuem Tab öffnen** rufst du das Ziel mit deinen eigenen Zugriffsrechten auf. Mit **Abbrechen** bleibst du im Dashboard. Die App öffnet über diesen Dialog ausschließlich die genannten internen Ziele. Die Vorschau selbst kann weiterhin keine neuen Tabs öffnen.

## Neue Datei und Text bearbeiten

Wähle **Optionen → Neu → Neue Datei** und gib einen freien Dateinamen ein. Die App öffnet die leere Textdatei im Reiter **Quelltext**. Pfadzeichen und reservierte interne Namen sind unzulässig.

Du kannst Textdateien auch mit unbekannter Endung wie `termine.ics` oder ganz ohne Endung wie `LICENSE` anlegen. Die App speichert sie als UTF-8-Text und behält den Dateinamen beim Download bei. Für bekannte Binärformate wie PDF, PNG oder ZIP verwende **Datei hochladen**.

Bei unbekannter oder fehlender Endung prüft die App den vorhandenen Inhalt. Du kannst ihn als Text öffnen und ersetzen, wenn die Datei höchstens 1 MiB groß ist und gültigen UTF-8-Text ohne binäre Steuerzeichen enthält. Erkennt die App am MIME-Typ ein Binärformat wie PDF, bleibt das Original nur zum Herunterladen verfügbar. Bei einem allgemeinen MIME-Typ wie `application/octet-stream` entscheidet der Inhalt.

1. Öffne eine Datei und wähle **Quelltext**. Über einen Dateilink mit `?view=source` gelangst du direkt dorthin. Ältere Links mit `?view=edit` funktionieren ebenfalls.
2. Mit Schreibrechten kannst du das Original im Editor ändern. Das gilt auch für HTML, XHTML, CSV und SVG. Mit Leserechten kannst du den Quelltext einsehen. Der Editor Monaco hebt mit Shiki die Syntax unterstützter Sprachen hervor. Falls der Editor nicht lädt, steht ein einfaches Textfeld zur Verfügung.
3. Wähle **Speichern** in der Leiste über dem Editor oder drücke im Code-Editor `Strg+S` bzw. auf dem Mac `⌘+S`. **Verwerfen** setzt den Entwurf zurück. Der Entwurf bleibt beim Wechsel zwischen den Dateireitern erhalten. Die HTML-Vorschau zeigt die zuletzt gespeicherte Fassung.

![Quelltext von index.html mit ungespeicherter Änderung und den Schaltflächen Verwerfen und Speichern](../../assets/datei-quelltexteditor.png)

Du kannst bis zu 1 MiB UTF-8-Text speichern. Hat jemand das Original inzwischen geändert, verhindert eine Konfliktmeldung das Überschreiben. Kopiere deinen Entwurf vor dem Neuladen und gleiche ihn mit der aktuellen Datei ab. Änderungen an PDF- und Office-Dateien nimmst du im jeweiligen Ursprungsprogramm vor. Ein Transkript bearbeitest du abschnittsweise.

Schlägt das Speichern einer Text- oder Codedatei teilweise fehl, stellt die App den bisherigen Stand wieder her. Kann sie die Wiederherstellung nicht abschließen, bleibt dein Entwurf im Editor erhalten und du erhältst eine entsprechende Meldung. Vorschau und Downloads liefern währenddessen den gesicherten vorherigen Stand. Versuche das Speichern erneut. Auch **Erneut verarbeiten** stellt den vorherigen Stand zuerst wieder her. Kopieren, Verschieben, Umbenennen und andere Überschreibungen bleiben bis dahin gesperrt. In der Ablage gilt das auch für das Verschieben in den Papierkorb.

Nach dem Speichern von HTML, XHTML, CSV oder SVG startet die Textextraktion erneut. Bei einfachen Text- und Codedateien kann die App den gespeicherten Text direkt verwenden. Während die App die Suche einer gemeinsamen Ablage im Hintergrund aktualisiert, kann die Datei vorübergehend in den Treffern fehlen. Falls die Verarbeitung oder Indexierung nicht starten konnte, bleibt die Datei gespeichert. Wähle in diesem Fall erneut **Speichern**.

## Einzelne Dateien verwalten

Das Aktionsmenü einer Datei steht in Tabelle, Kachel- und Spaltenansicht sowie in der geöffneten Datei unter **Optionen** zur Verfügung. In Kacheln sitzt der **…**-Knopf innerhalb des Attachments, in Tabellen am rechten Zeilenrand. Ein Rechtsklick auf eine Dateikachel, eine Dateizeile der Tabelle oder einen Dateieintrag der Spaltenansicht öffnet dieselben Dateiaktionen. In gemeinsamen Ablagen erfordern Änderungen mindestens `editor`; für Chat- und Transkriptionsdateien brauchst du Zugriff auf die jeweilige Aktivität. Lesende Konten sehen die Downloadaktionen und können eine Datei in eine Ablage mit eigenen Schreibrechten kopieren.

- **Original herunterladen** liefert die gespeicherte Originaldatei. **Verarbeiteten Text herunterladen** liefert, falls verfügbar, den extrahierten Text als Markdown oder das Transkript einschließlich manueller Textkorrekturen als Textdatei.
- **Umbenennen** ändert den Namen innerhalb desselben Ordners. Die Dateiendung bleibt erhalten; Original, verarbeitete Begleitdaten und vorhandene Suchindexeinträge werden gemeinsam angepasst. Namenskollisionen werden abgewiesen. Falls das abschließende Entfernen des alten Namens scheitert, bleibt die vollständige neue Kopie erhalten; kontrolliere beide Einträge vor einem erneuten Versuch.
- **In den Papierkorb** entfernt die Datei nach Bestätigung aus der Ablage und aus den Suchergebnissen. Du hast 30 Tage Zeit, sie wiederherzustellen. In Chats und Transkriptionsaktivitäten entfernt **Datei löschen** die Datei weiterhin endgültig.
- **Erneut verarbeiten** fragt nach Bestätigung, behält das Original und erstellt die abgeleiteten Inhalte erneut. Bisherige Extraktionen und manuelle Transkriptkorrekturen werden dadurch ersetzt. Für Audio und Video muss ein Transkriptor konfiguriert sein. Der Status erscheint in der Liste; laufende Verarbeitung wird nicht doppelt gestartet. Währenddessen sind Umbenennen und Löschen gesperrt.

## Zwei Dateiversionen vergleichen

Für den **Versionsverlauf** brauchst du mindestens die Rolle **Bearbeiter:in** und Schreibrechte an der Dokumentenablage. Der Verlauf enthält den aktuellen Stand und bis zu 20 frühere Versionen derselben Datei. Dateien aus Chats, Transkriptionsaktivitäten und dem Papierkorb kannst du hier nicht vergleichen.

![Versionsverlauf mit den Aktionen Vergleichen und Wiederherstellen bei einer früheren Fassung](../../assets/datei-versionen.png)

1. Öffne die Datei und wähle **Versionsverlauf**. Du erreichst den Reiter auch über **… → Versionsverlauf** in der Dateiliste oder über einen Dateilink mit `?view=history`.
2. Wähle bei einer früheren Version **Vergleichen**. Die App zeigt diese Fassung unter **Vorher** und die aktuell gespeicherte Fassung unter **Nachher**.
3. Wähle bei Bedarf zwei andere Stände, etwa zwei frühere Versionen. Beide müssen verschieden sein. Mit **Versionen vertauschen** kehrst du die Richtung des Vergleichs um.
4. Wechsle zwischen **Nebeneinander** und **Untereinander**. Dein Browser merkt sich die Auswahl für alle Dateien unabhängig von der Lesebreite. Auf schmalen Bildschirmen erscheinen die Texte automatisch untereinander. Sobald wieder genug Platz ist, gilt deine gespeicherte Auswahl.
5. Springe mit den Pfeilen nach oben und unten zur vorherigen oder nächsten Änderung. **+** zeigt die Anzahl hinzugefügter Zeilen, **−** die Anzahl entfernter Zeilen. Zeilennummern und farbige Markierungen helfen dir, auch einzelne geänderte Wörter zu finden.
6. Über **Versionsverlauf** kehrst du zur Liste zurück.

![Farblich markierte Änderungen im Quelltext zweier Versionen einer HTML-Startdatei](../../assets/datei-vergleich.png)

Der Vergleich ist schreibgeschützt. Ein offener Entwurf bleibt erhalten und fließt nicht in den Vergleich ein. Hat sich der Verlauf inzwischen geändert, wähle **Versionsverlauf neu laden** und danach erneut die beiden Stände.

| Dateityp                                                      | Was du vergleichst                                                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Text- und Codedateien einschließlich HTML, XHTML, SVG und CSV | Den gespeicherten Originalquelltext.                                                                          |
| PDF, Office-Dateien, Bilder und andere Binärformate           | Den als Markdown extrahierten Text, sofern er für beide Versionen vorliegt.                                   |
| Audio und Video                                               | Die gespeicherten Transkripte einschließlich manueller Korrekturen, sofern sie für beide Versionen vorliegen. |

Die Grenze von 1 MiB gilt für jede Fassung einzeln. Bei Quelltext zählt die Größe der UTF-8-Originaldatei, bei Markdown und Transkripten die Größe der gespeicherten Begleitdatei. Die App vergleicht weder Bildpunkte noch Binärdaten. So können zwei unterschiedlich gestaltete PDF-Dateien im Textvergleich gleich aussehen.

## Eine frühere Version wiederherstellen

1. Öffne **Versionsverlauf** und prüfe Datum, Uhrzeit, Dateigröße und die Person, die den Stand gespeichert hat. Bei Änderungen durch einen Agenten steht neben der Person, die ihn verwendet hat, der Agent mit einem Robotersymbol. Mit **Vergleichen** kannst du [die Textänderungen prüfen](#zwei-dateiversionen-vergleichen).
2. Bei ungespeicherten Änderungen ist die Wiederherstellung gesperrt. Speichere oder verwirf den Entwurf unter **Quelltext** oder schließe die Korrektur des Abschnitts unter **Transkription** ab.
3. Wähle im **Versionsverlauf** beim gewünschten Stand **Wiederherstellen** und bestätige. Dieser Stand wird zur aktuellen Version. Auch der zuvor aktuelle Stand bleibt im Verlauf.

Beim Wiederherstellen wird der gesamte Inhalt einschließlich der gespeicherten verarbeiteten Inhalte übernommen. Es lassen sich keine einzelnen Textänderungen herauslösen. Für Dateien aus der Zeit vor der Versionierung beginnt der Verlauf mit der nächsten Änderung. Wenn zur ursprünglichen Fassung kein Name vorliegt, steht dort **Unbekannte Person**.

Die interne Begleitdatei mit der Endung `.mdc` speichert den aktuellen extrahierten Text und bleibt in der Dateiliste verborgen. Sie enthält keinen eigenen Änderungsverlauf. Ältere Extraktionen bleiben lesbar.

## Dateien aus dem Papierkorb zurückholen

Für den Papierkorb brauchst du mindestens die Rolle **Bearbeiter:in** im Arbeitsplatz der Dokumentenablage.

1. Wähle in einem beliebigen Ordner **Optionen → Papierkorb**. Die Liste enthält die gelöschten Dateien der gesamten Ablage. Bei vielen Einträgen kannst du nach Pfad, Person oder Agent suchen.
2. Prüfe den ursprünglichen Pfad, den Löschzeitpunkt, die Person und gegebenenfalls den Agenten. Die Angabe **Wiederherstellbar bis** zeigt für jede Datei die Frist von 30 Tagen ab dem Löschen.
3. Wähle **Wiederherstellen** und bestätige. Die Datei kehrt mit ihrem Versionsverlauf an ihren bisherigen Platz zurück. Ist der Pfad bereits belegt, bleibt die dort vorhandene Datei unverändert. Benenne sie um oder verschiebe sie und wiederhole die Wiederherstellung.

![Papierkorb mit Dateipfaden, verantwortlichen Personen und Fristen zur Wiederherstellung](../../assets/datei-papierkorb.png)

Nach Ablauf der Frist kannst du die Datei und ihren Verlauf nicht mehr zurückholen. Das [Löschen einer gesamten Dokumentenablage](edit.md#kopieren-und-löschen) entfernt auch den Zugriff auf deren Papierkorb.

## Kopieren und Verschieben

1. Öffne das Aktionsmenü einer einzelnen Datei und wähle **Kopieren** oder **Verschieben**.
2. Wähle den aktuellen Speicherort oder eine beschreibbare Dokumentenablage. Bei Ablagen zeigt die Auswahl auch den Arbeitsplatz an.
3. Öffne einen vorhandenen Zielordner und bestätige die Auswahl.

Zum Kopieren genügen Leserechte an der Quelle und Schreibrechte am Ziel. Verschieben verlangt zusätzlich Schreibrechte an der Quelle. Das gilt auch für Transfers aus Chat- und Transkriptionsdateien oder zwischen verschiedenen Ablagen. Ein vorhandener Dateiname wird nicht überschrieben; derselbe Quell- und Zielpfad ist nicht zulässig.

Beim Umbenennen oder Verschieben innerhalb einer Ablage folgt der Verlauf der Datei. Das Wiederherstellen einer Version behält den aktuellen Pfad bei. Eine Kopie oder eine in eine andere Ablage verschobene Datei beginnt am Ziel einen eigenen Verlauf. Beim Verschieben in eine andere Ablage findest du die ursprüngliche Datei für 30 Tage im Papierkorb der Quelle.

Original und verarbeitete Inhalte werden zusammen übertragen. Manuelle Transkriptkorrekturen bleiben erhalten. Im Ziel einer Dokumentenablage wird der Suchindex aus dem vorhandenen Text neu aufgebaut; vorhandene Transkripte werden dabei nicht erneut transkribiert. Fehlen verarbeitete Inhalte, versucht die normale Verarbeitung sie zu erzeugen. Während einer laufenden Dateiverarbeitung ist der Transfer gesperrt.

**Verschieben** entfernt die Quelle erst nach erfolgreichem Kopieren. Scheitert das Entfernen, bleibt die vollständige Zielkopie erhalten: Prüfe beide Speicherorte vor einem weiteren Versuch. Wird ein Fehler beim Einreihen der Verarbeitung angezeigt, liegt die Datei bereits am Ziel; verwende dort bei Bedarf **Erneut verarbeiten**.

## Ordner löschen und aktuelle Grenzen

Wähle im **…**-Menü eines Ordners oder nach einem Rechtsklick **In den Papierkorb**. Prüfe den Ordnernamen und bestätige. Die Ablage entfernt den Ordner und seine Unterordner. Die enthaltenen Dateien kannst du 30 Tage lang einzeln über den Papierkorb zurückholen. Leere Ordner bleiben nicht erhalten. Das Hauptverzeichnis, der aktuell geöffnete Ordner und dessen übergeordnete Ordner lassen sich hier nicht entfernen. Für Chat- und Transkriptionsdateien gilt weiterhin **Ordner löschen** ohne Papierkorb.

Auch beim Entfernen eines Ordners werden die Suchindexeinträge jeder enthaltenen Datei entfernt. Bei einem Fehler oder einer wartenden oder laufenden Verarbeitung stoppt der Vorgang. Bereits verschobene Dateien bleiben im Papierkorb. Lade die Ansicht neu und wiederhole den Vorgang für die verbliebenen Dateien, sobald die Verarbeitung abgeschlossen oder der Fehler behoben ist. Scheitert nur das Entfernen einer Datei nach der Indexbereinigung, bleibt sie bis zur erneuten Indexierung aus der Suche ausgeschlossen.

Die hier beschriebenen Dateiaktionen beziehen sich jeweils auf eine einzelne Datei. Ganze Ordner oder mehrere Dateien gleichzeitig lassen sich nicht kopieren oder verschieben. Bei Copy-/Move-Aufrufen durch den Agenten werden fehlende Zielordner einschließlich verschachtelter Unterordner automatisch angelegt. Belegt eine Datei einen Teil des Ordnerpfads, wird der Transfer abgewiesen. Die Dateiansicht bietet weiterhin die Auswahl eines vorhandenen Zielordners.

## Zugehörige MCP-Werkzeuge

Bei Ablagedateien liefern etwa `platform_files_list`, `platform_file_read`, `platform_documents_search` und `platform_file_write` den App-Pfad in `appUrl`. Übernimm diesen Wert unverändert in Links. Bei `platform_file_download` führt `appUrl` zur Datei in der App, während `url` das Original nur für kurze Zeit zum Download bereitstellt. Das Bestätigen eines Links in der HTML-Vorschau ist eine persönliche Entscheidung im Browser und steht als Werkzeug nicht zur Verfügung.

- `platform_files_list`: Dateien und Ordner auflisten. Mindeststufe: **Benutzer:in**.
- `platform_file_upload`: Datei bis 1 MiB als Base64 hochladen und verarbeiten. Mindeststufe: **Bearbeiter:in**.
- `platform_file_upload_url`: Uploadadresse für größere Dateien erhalten. Mindeststufe: **Bearbeiter:in**.
- `platform_file_download` liefert ab **Benutzer:in** mit Leserechten eine 60 Sekunden gültige Downloadadresse für das Original.
- `platform_file_read` liefert ab **Benutzer:in** mit Leserechten den aktuellen Text, extrahiertes Markdown oder die Transkriptabschnitte. Wenn die Verarbeitung noch keinen Inhalt geliefert hat, meldet es `content_unavailable`.
- `platform_file_write` speichert ab **Bearbeiter:in** mit Schreibrechten ein vollständiges Text- oder Codeoriginal bis 1 MiB UTF-8. Zum Anlegen setze `createIfMissing` auf `true`. Übergib bei Änderungen den bisherigen Quelltext als `expectedText` für die Konfliktprüfung. Bei HTML, XHTML, CSV und SVG erhältst du ihn über `platform_file_download`. Extrahiertes Markdown und Transkripte sind hier schreibgeschützt.
- `platform_file_process` startet ab **Bearbeiter:in** mit Schreibrechten die Verarbeitung erneut. Bei Medien benötigt die Ablage einen Transkriptor. `platform_transcription_segment_update` korrigiert oder prüft mit denselben Rechten einen einzelnen Transkriptabschnitt.
- `platform_file_delete` verschiebt eine Ablagedatei oder die Dateien eines Ordners für 30 Tage in den Papierkorb und entfernt ihre Suchindexeinträge. Mindeststufe **Bearbeiter:in** mit Schreibrechten für die Ablage. Dateien in Verarbeitung sind gesperrt.
- `platform_file_history` liefert für eine Ablage mit Dateipfad den Versionsverlauf, ohne Dateipfad den Papierkorb. Mindeststufe **Bearbeiter:in** mit Schreibrechten für die Ablage. Es sind höchstens 20 frühere Versionen je Datei verfügbar.
- `platform_file_compare` liefert ab **Bearbeiter:in** mit Schreibrechten an der Ablage die Texte zweier gespeicherter Versionen. Übergib `repositoryId`, `path` und zwei verschiedene IDs aus `platform_file_history` als `fromId` und `toId`. Vergleichst du mit dem aktuellen Stand, ist dessen `createdAtISO` als `currentCreatedAtISO` erforderlich. Wie beim [Versionsvergleich](#zwei-dateiversionen-vergleichen) gilt die Grenze von 1 MiB je Stand. Die farbige Darstellung erzeugt die Web-App. Wie du längere Texte in Abschnitten abrufst und den aktuellen Stand prüfst, steht unter [Plattformzugriff](../../agent/edit/plattformzugriff.md#voraussetzungen-und-grenzen).
- `platform_file_restore` stellt anhand der Ablage, des Dateipfads und der Eintrags-ID eine frühere Version oder eine Datei aus dem Papierkorb wieder her. Mindeststufe **Bearbeiter:in** mit Schreibrechten für die Ablage. Die Wiederherstellung aus dem Papierkorb erfordert einen freien Zielpfad und eine noch laufende Frist.
- `platform_file_transfer` kopiert, verschiebt oder benennt Dateien ab **Bearbeiter:in** um. Erforderlich sind Leserechte an der Quelle und Schreibrechte am Ziel, beim Verschieben auch Schreibrechte an der Quelle. Vorhandene Ziele werden nicht überschrieben.

Die Startdateien und das automatische Öffnen verwaltest du mit `platform_repository_update` ab **Arbeitsplatzadministrator:in** für die betroffene Ablage. Die HTML-Datei und `schornai-manifest.json` kannst du mit `platform_file_write` ab **Bearbeiter:in** speichern. Die [SDK-Dialoge und Live-Abonnements](sdk.md#zugehörige-mcp-werkzeuge) benötigen die persönliche Vorschau im Browser. Die Auswahl des Dateireiters, die interaktive HTML-Vorschau, die Darstellung im Editor, der Mediaplayer und das Vollbild laufen im Browser und stehen über MCP nicht zur Verfügung. Auch die Lesebreite und die Anordnung im Versionsvergleich speichert der Browser lokal. MCP hat darauf keinen Zugriff.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).
