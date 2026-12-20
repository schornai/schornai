---
title: "Dateien hochladen, öffnen und organisieren"
description: "Die gemeinsame Dateiansicht in Ablagen, Chats und Transkriptionen bedienen."
lang: de
meta:
  app_urls: ["/app/documents/[documentRepositoryId]/files/[[...path]]"]
  required_role: "Benutzer:in (user) zum Lesen; Bearbeiter:in (editor) oder höher zum Ändern gemeinsamer Ablagedateien."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Zugängliche Ablage; für Uploads und Änderungen Schreibrechte."
  status: "verfügbar"
  last_verified: "2026-12-20"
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
      "apps/web/app/_actions/storageHistory.ts",
      "apps/web/app/_actions/storageRestore.ts",
      "apps/web/app/_components/StorageActionMenu.tsx",
      "apps/web/app/_components/StorageObjectActions.tsx",
      "apps/web/app/_components/StorageFilePreview.tsx",
      "apps/web/app/_components/StorageFileEditor.tsx",
      "apps/web/app/_actions/storageUpdateFileText.ts",
      "apps/web/app/_components/StorageFilePreviewMDC.tsx",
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

Unter **Optionen** wählst du Tabelle oder kleine, mittlere beziehungsweise große Kacheln. Sortierung ist nach Name, Größe, Erstellungs- und Änderungsdatum möglich. Gruppieren kannst du unter anderem nach Anfangsbuchstaben, Dateityp oder Datum. **Ansicht speichern** merkt sich deine Auswahl für diese Ansicht.

Ein Rechtsklick auf eine freie Fläche der Dateiansicht öffnet dieselben Aktionen wie **Optionen**. Die Ordneraktionen beziehen sich auf den aktuell geöffneten Ordner, auch in der Spaltenansicht.

## Vorschau und Dateitypen

Die Vorschau zeigt extrahierten Text mit erkannten Tabellen und Listen, Markdown, Quelltext, Bilder oder ein Transkript. Bei DOCX können Aufzählungen als einzelne Absätze mit Listenzeichen erscheinen. Öffne das Original, um Seitenlayout, Hervorhebungen, Listeinrückungen und wichtige Tabellenwerte zu prüfen.

Text- und Codedateien sowie verbreitete Dokument-, Tabellen- und Präsentationsformate werden anhand ihres Typs verarbeitet. Audio und Video benötigen einen Transkriptor. Bei **Unbekanntes Dateiformat** exportiere das Original in ein unterstütztes Format, beispielsweise ein Textdokument als UTF-8-Datei, und lade die exportierte Datei hoch.

Originale mit aktiven Inhalten, etwa HTML- und SVG-Dateien, werden beim direkten Öffnen als Download ausgeliefert. Zum Lesen in der App verwende die verarbeitete Textvorschau.

## Neue Datei und Text bearbeiten

Wähle **Optionen → Neu → Neue Datei** und gib einen Dateinamen ein. Beliebige Dateiendungen sind erlaubt. Die Datei wird zunächst leer angelegt. Erkannte Text- und Codedateien öffnen direkt die Bearbeitungsansicht; bei anderen Dateitypen bleibst du im Ordner. Bestehende Dateinamen, Pfadzeichen und reservierte interne Namen werden abgewiesen.

Ohne Ansichtsparameter oder mit `?view=preview` öffnet sich die Vorschau; `?view=edit` öffnet die Bearbeitung, sofern die Datei bearbeitbar ist und du Schreibrechte hast.

In der Dateivorschau findest du **Optionen** rechts oben im Kopfbereich. **Optionen → Bearbeiten** öffnet Textdateien oder bereits verarbeitete Inhalte in einem Textfeld mit Monospace-Schrift. **Speichern** übernimmt den Text, **Abbrechen** verwirft ungespeicherte Eingaben. Speichern ist auf 1 MiB UTF-8-Text begrenzt. Wurde der Text inzwischen geändert, verhindert eine Konfliktmeldung das Überschreiben.

Bei Text- und Codedateien wird auch die Originaldatei aktualisiert. Bei PDF-, Office- und Mediendateien bleibt das Original unverändert. Eine Bearbeitung des gesamten Transkripts wird als Textkorrektur gespeichert; die ursprünglichen Zeitmarken bleiben intern erhalten. Die Vorschau zeigt dann den korrigierten Gesamttext anstelle der Segmentbearbeitung und bietet keinen SRT-Export dieser Korrektur an.

Schlägt das Speichern einer Text- oder Codedatei teilweise fehl, stellt die App den bisherigen Stand wieder her. Kann sie die Wiederherstellung nicht abschließen, bleibt dein Entwurf im Editor erhalten und du erhältst eine entsprechende Meldung. Vorschau und Downloads liefern währenddessen den gesicherten vorherigen Stand. Versuche das Speichern erneut. Auch **Erneut verarbeiten** stellt den vorherigen Stand zuerst wieder her. Kopieren, Verschieben, Umbenennen und andere Überschreibungen bleiben bis dahin gesperrt. In der Ablage gilt das auch für das Verschieben in den Papierkorb.

Anlegen und Speichern starten keine Textextraktion oder Transkription. Nach dem Speichern wird der Suchindex einer gemeinsamen Ablage aus dem gespeicherten Text aktualisiert. Falls das Einreihen zur Indexierung scheitert, bleibt der Text gespeichert und eine Meldung fordert zum erneuten Speichern auf.

## Einzelne Dateien verwalten

Das Aktionsmenü einer Datei steht in Tabelle, Kachel- und Spaltenansicht sowie in der Vorschau zur Verfügung. In Kacheln sitzt der **…**-Knopf innerhalb des Attachments, in Tabellen am rechten Zeilenrand. Ein Rechtsklick auf eine Dateikachel, eine Dateizeile der Tabelle oder einen Dateieintrag der Spaltenansicht öffnet dieselben Dateiaktionen. In gemeinsamen Ablagen erfordern Änderungen mindestens `editor`; für Chat- und Transkriptionsdateien brauchst du Zugriff auf die jeweilige Aktivität. Lesende Konten sehen die Downloadaktionen und können eine Datei in eine Ablage mit eigenen Schreibrechten kopieren.

- **Original herunterladen** liefert die gespeicherte Originaldatei. **Verarbeiteten Text herunterladen** liefert, falls verfügbar, den extrahierten Text als Markdown oder das Transkript einschließlich manueller Textkorrekturen als Textdatei.
- **Umbenennen** ändert den Namen innerhalb desselben Ordners. Die Dateiendung bleibt erhalten; Original, verarbeitete Begleitdaten und vorhandene Suchindexeinträge werden gemeinsam angepasst. Namenskollisionen werden abgewiesen. Falls das abschließende Entfernen des alten Namens scheitert, bleibt die vollständige neue Kopie erhalten; kontrolliere beide Einträge vor einem erneuten Versuch.
- **In den Papierkorb** entfernt die Datei nach Bestätigung aus der Ablage und aus den Suchergebnissen. Du hast 30 Tage Zeit, sie wiederherzustellen. In Chats und Transkriptionsaktivitäten entfernt **Datei löschen** die Datei weiterhin endgültig.
- **Erneut verarbeiten** fragt nach Bestätigung, behält das Original und erstellt die abgeleiteten Inhalte erneut. Manuelle Änderungen an verarbeiteten Texten und Transkripten werden dadurch überschrieben. Für Audio und Video muss ein Transkriptor konfiguriert sein. Der Status erscheint in der Liste; laufende Verarbeitung wird nicht doppelt gestartet. Währenddessen sind Umbenennen und Löschen gesperrt.

## Eine frühere Version wiederherstellen

1. Öffne in der Dokumentenablage das **…**-Menü einer Datei oder in der Dateivorschau **Optionen**. Beende vorher die Textbearbeitung.
2. Wähle **Versionsverlauf**. Du siehst Datum, Uhrzeit, Dateigröße und die Person, die den Stand gespeichert hat. Bei Änderungen durch einen Agenten steht neben der Person, die ihn verwendet hat, der Agent mit einem Robotersymbol.
3. Wähle beim gewünschten Stand **Wiederherstellen** und bestätige. Dieser Stand wird zur aktuellen Version. Auch der zuvor aktuelle Stand bleibt im Verlauf.

![Versionsverlauf mit aktueller Agentenänderung und einer früheren manuellen Änderung](../../assets/datei-versionen.png)

Der Verlauf umfasst den aktuellen Stand und bis zu 20 frühere Versionen. Beim Wiederherstellen wird der gesamte Inhalt einschließlich der gespeicherten verarbeiteten Inhalte übernommen. Es lassen sich keine einzelnen Textänderungen herauslösen. Für Dateien aus der Zeit vor der Versionierung beginnt der Verlauf mit der nächsten Änderung. Wenn zur ursprünglichen Fassung kein Name vorliegt, steht dort **Unbekannte Person**.

Für den Verlauf und den Papierkorb brauchst du mindestens die Rolle **Bearbeiter:in** im Arbeitsplatz der Ablage. Beide Funktionen gelten nur für Dateien von Dokumentenablagen.

## Dateien aus dem Papierkorb zurückholen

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

- `platform_files_list`: Dateien und Ordner auflisten. Mindeststufe: **Benutzer:in**.
- `platform_file_upload`: Datei bis 1 MiB als Base64 hochladen und verarbeiten. Mindeststufe: **Bearbeiter:in**.
- `platform_file_upload_url`: Uploadadresse für größere Dateien erhalten. Mindeststufe: **Bearbeiter:in**.
- `platform_file_download`: Kurzlebige Downloadadresse für Originaldatei erhalten. Mindeststufe: **Benutzer:in**.
- `platform_file_delete` verschiebt eine Ablagedatei oder die Dateien eines Ordners für 30 Tage in den Papierkorb und entfernt ihre Suchindexeinträge. Mindeststufe **Bearbeiter:in** mit Schreibrechten für die Ablage. Dateien in Verarbeitung sind gesperrt.
- `platform_file_history` liefert für eine Ablage mit Dateipfad den Versionsverlauf, ohne Dateipfad den Papierkorb. Mindeststufe **Bearbeiter:in** mit Schreibrechten für die Ablage. Es sind höchstens 20 frühere Versionen je Datei verfügbar.
- `platform_file_restore` stellt anhand der Ablage, des Dateipfads und der Eintrags-ID eine frühere Version oder eine Datei aus dem Papierkorb wieder her. Mindeststufe **Bearbeiter:in** mit Schreibrechten für die Ablage. Die Wiederherstellung aus dem Papierkorb erfordert einen freien Zielpfad und eine noch laufende Frist.
- `platform_file_transfer`: Datei kopieren, verschieben oder umbenennen. Mindeststufe: **Bearbeiter:in**.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../../agent/edit/plattformzugriff.md).
