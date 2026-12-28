---
title: "XRAG-Pakete bereitstellen"
description: "Objekte mit Dateien als XRAG übertragen, Sammelarchive erstellen und Modelle oder Updates verteilen."
lang: de
meta:
  app_urls:
    [
      "/settings/xrag",
      "/app/xrag",
      "/app/xrag/import",
      "/app/xrag/export",
      "/app/xrag/import/[id]",
      "/api/xrag/download/[...path]",
      "/api/xrag/upload/[...path]",
      "/api/storage/upload/resumable/[[...path]]",
      "/api/service/ollama",
      "/api/service/artifacts",
      "/api/service/artifacts/[id]",
    ]
  required_role: "Arbeitsplatzadministrator:in für Objektexporte und Ressourcenimporte; globale Administrator:in für Modell- und Plattformimporte."
  role_scope: "Jeweiliger Arbeitsplatz für Ressourcen; gesamte Instanz für Modelle und Plattformupdates."
  prerequisites: "Vertrauenswürdiges XRAG-Paket; Service mit passender Dienstkonfiguration und Freigabetoken."
  status: "verfügbar"
  last_verified: "2026-12-26"
  source_files:
    [
      "apps/web/app/(main)/app/xrag/page.tsx",
      "apps/web/app/(main)/app/xrag/import/page.tsx",
      "apps/web/app/(main)/app/xrag/export/page.tsx",
      "apps/web/app/(main)/app/xrag/_components/XRAGImportUpload.tsx",
      "apps/web/app/(main)/app/xrag/import/[id]/page.tsx",
      "apps/web/app/(main)/app/xrag/_components/XRAGTransfer.tsx",
      "apps/web/app/(main)/app/xrag/_components/XRAGImportContents.tsx",
      "apps/web/app/(main)/app/xrag/_actions/previewXRAGImport.ts",
      "apps/web/app/(main)/app/xrag/_actions/importXRAG.ts",
      "apps/web/app/(main)/app/databases/_components/DatabaseInfo.tsx",
      "apps/web/app/(main)/app/databases/_components/DatabaseEditor.tsx",
      "packages/realtime/src/platform/xragTools.ts",
      "packages/realtime/src/platform/registry.ts",
      "apps/web/app/_components/xrag/XRAGExportButton.tsx",
      "apps/web/app/api/xrag/download/[...path]/route.ts",
      "apps/web/app/api/xrag/upload/[...path]/route.ts",
      "apps/web/app/api/storage/upload/resumable/[[...path]]/route.ts",
      "apps/web/lib/xrag/downloadUrl.ts",
      "apps/web/lib/xrag/getXRAGContext.ts",
      "packages/database/src/xrag/getXRAGExportDownload.ts",
      "apps/web/lib/resumeUpload.ts",
      "packages/database/src/xrag/getModelExportSource.ts",
      "packages/database/src/xrag/installedModelArchive.ts",
      "packages/database/src/xrag/getRepositoryExportFiles.ts",
      "packages/database/src/xrag/getDatabaseExport.ts",
      "packages/database/src/xrag/stageDatabaseImport.ts",
      "packages/database/src/xrag/getDatabaseTableOrigins.ts",
      "packages/database/src/database/stageDatabaseAttachment.ts",
      "packages/database/src/xrag/_databaseSnapshot.ts",
      "packages/database/src/database/views.ts",
      "supabase/migrations/20261226092002_database_views.sql",
      "supabase/migrations/20261226101433_database_kanban_order.sql",
      "supabase/migrations/20261226120526_database_kanban_columns.sql",
      "packages/database/src/xrag/withTransferArchives.ts",
      "packages/database/src/xrag/exportResource.ts",
      "packages/database/src/xrag/resolveDatabaseReferences.ts",
      "packages/database/src/xrag/prepareResourceImport.ts",
      "supabase/migrations/20261220151000_xrag_databases.sql",
      "supabase/migrations/20261221100000_xrag_database_limits_and_drafts.sql",
      "supabase/migrations/20261221172441_database_row_ownership.sql",
      "supabase/migrations/20261221175316_database_editor_write_protection.sql",
      "supabase/migrations/20261224181306_database_row_access_rules.sql",
      "supabase/migrations/20261224201708_database_private_reads.sql",
      "supabase/migrations/20261224201715_xrag_authorization_and_access_links.sql",
      "packages/database/src/database/rowAccess.ts",
      "supabase/migrations/20261221172442_database_admin_access.sql",
      "packages/database/src/xrag/resource.ts",
      "packages/xrag/src/resourceArchive.ts",
      "apps/web/app/_components/xrag/XRAGObjectActions.tsx",
      "apps/web/app/(main)/app/xrag/_components/XRAGPackages.tsx",
      "apps/web/app/_components/xrag/XRAGPackageAddDialog.tsx",
      "apps/web/app/(main)/app/xrag/_components/XRAGPackageCreateForm.tsx",
      "apps/web/app/_components/xrag/XRAGIdentitySettings.tsx",
      "packages/database/src/xrag/importXRAGTransfer.ts",
      "packages/database/src/xrag/getImportBackups.ts",
      "packages/database/src/xrag/validateRepositoryFiles.ts",
      "supabase/migrations/20261220134856_xrag_repository_versions.sql",
      "packages/database/src/xrag/recoverXRAGImport.ts",
      "apps/web/app/(main)/app/xrag/_actions/prepareXRAGUpload.ts",
      "packages/database/src/xrag/prepareXRAGTransfer.ts",
      "packages/database/src/xrag/getPreparedXRAGImport.ts",
      "packages/database/src/xrag/getXRAGImportStatus.ts",
      "packages/database/src/xrag/queueXRAGPreparation.ts",
      "supabase/migrations/20261121135207_retain_xrag_import_originals.sql",
      "supabase/migrations/20261121171026_reserve_xrag_import_before_file_planning.sql",
      "packages/database/src/xrag/deletePreparedXRAGTransfer.ts",
      "supabase/migrations/20261115133603_xrag_import_export.sql",
      "packages/realtime/src/platform/processXRAGImportFiles.ts",
      "packages/realtime/src/platform/storageTools.ts",
      "packages/database/src/xrag/exportXRAG.ts",
      "packages/database/src/xrag/setResourceIdentity.ts",
      "apps/web/app/(settings)/settings/xrag/_components/XRAGUpload.tsx",
      "apps/web/app/(settings)/settings/xrag/_components/XRAGUploadProvider.tsx",
      "apps/web/app/(settings)/settings/xrag/_components/XRAGPublicationStatus.tsx",
      "apps/web/lib/resumeUpload.ts",
      "apps/web/app/(settings)/settings/xrag/_actions/submitXRAG.ts",
      "apps/web/app/api/service/ollama/route.ts",
      "packages/service/src/ollamaModels.ts",
      "packages/database/src/xrag/_modelAccess.ts",
      "apps/web/app/api/service/artifacts/route.ts",
      "apps/web/app/api/service/artifacts/[id]/route.ts",
      "packages/database/src/xrag/publishArtifact.ts",
      "packages/database/src/xrag/processArtifactPublication.ts",
      "packages/database/src/xrag/getArtifactPublication.ts",
      "packages/database/src/xrag/cleanupArtifactPublications.ts",
      "apps/realtime/src/artifacts/worker.ts",
      "apps/realtime/src/scheduler/startScheduler.ts",
      "packages/database/src/xrag/cleanupXRAGTransfers.ts",
      "packages/service/src/artifactDownload.ts",
      "packages/database/src/xrag/exportXRAGPackage.ts",
      "packages/database/src/xrag/processXRAGExport.ts",
      "packages/database/src/xrag/streamPackageExport.ts",
      "apps/realtime/src/xrag/worker.ts",
      "apps/web/app/(main)/app/xrag/_components/XRAGExportJobs.tsx",
      "packages/database/src/xrag/getXRAGRelatedObjects.ts",
      "packages/database/src/xrag/resolveExternalXRAGModels.ts",
      "packages/database/src/xrag/inspectXRAGTransfer.ts",
      "packages/database/src/xrag/selectXRAGImportEntries.ts",
      "packages/database/src/xrag/listXRAGTransfers.ts",
      "packages/database/src/xrag/deleteXRAGTransfer.ts",
      "apps/web/app/(main)/app/xrag/_actions/getXRAGPackageOptions.ts",
      "packages/service/src/activateArtifactDirectory.ts",
      "packages/service/src/artifacts.ts",
      "packages/xrag/src/archive.ts",
      "packages/service/src/installer.ts",
      "packages/xrag/update/bundleUpdate.mts",
    ]
---

# XRAG-Pakete bereitstellen

Über den privaten Dateikatalog verteilst du XRAG-Pakete an deine
[Services](../box-admin/index.md). Jeder Service bezieht die Pakete, die zu seiner
Plattform, Architektur und den ausgewählten Diensten passen. Vorübergehend offline
befindliche Maschinen können die Dateien nach ihrer Wiederverbindung beziehen.

![XRAG-Uploadbereich](../assets/xrag.png)

## Einzelnes Objekt herunterladen

Speichere Änderungen, bevor du ein Objekt exportierst oder zu einem Paket hinzufügst. Öffne **Info** für den Agenten, den Transkriptor, die Dokumentenablage, die [Datenbank](../app/databases.md) oder deine Automation. Für ein lokales Modell öffnest du in den Einstellungen **Modelle** und wählst die Modellkarte.

Mit **XRAG exportieren** lädst du das Objekt als `.xrag.tar` herunter. Bei einem Abbruch kannst du den Download in der Infoansicht erneut starten.

- Eine **Dokumentenablage** enthält ihre Konfiguration und alle aktuellen Dateien einschließlich vorhandener Text- und Transkriptdateien. Frühere Versionen und der Papierkorb bleiben auf der Quellinstanz.
- Der [Datenbankexport](#datenbanken-mit-agenten-und-automationen-übertragen) umfasst alle Tabellen einschließlich privater Zeilen und ihrer Anhänge. Gib Archiv und Downloadlink nur an Personen weiter, die diese Daten sehen dürfen.
- Bei **lokalen Modellen** brauchen automatisch erkannte, nicht veröffentlichte Ollama-Modelle für den Export und die Paketauswahl globale Administratorrechte. Der Export liest die installierten Gewichte und die Konfiguration von Whisper oder das Manifest und die darin genannten Blobs von Ollama auf dem Core-Host. Das Archiv entsteht beim Herunterladen. Läuft das Modell ausschließlich auf einem anderen Rechner, kann der Core-Host ein veröffentlichtes Modellarchiv aus dem Dateikatalog verwenden. Unterstützt dein Browser Teilabrufe, kannst du den Download fortsetzen, solange du Zugriff hast und dieselbe Modellversion verfügbar ist.

Externe Modelle werden über **Anbieter und Modellkennung** mit bereits
eingerichteten Modellen auf der Zielinstanz verbunden. Ein eindeutiger Treffer
wird automatisch verwendet. Bei mehreren Treffern wählst du in der Importvorschau
die gewünschte Verbindung aus. Ohne Treffer kannst du trotzdem importieren;
der Agent zeigt **Unbekanntes Modell**, bis du eines auswählst. Das gilt auch für
Modellüberschreibungen einzelner Rollen.

Verwendet werden die vorhandenen Zugangsdaten der Zielinstanz. API-Schlüssel,
Header, Endpunkte und andere Verbindungsdaten werden nicht übertragen oder
überschrieben. Die Zuordnung wird beim Import erneut geprüft. Ältere Archive
ohne Anbieter und Modellkennung können nur eine noch vorhandene identische
Modellreferenz nutzen; für automatische Zuordnung zwischen Instanzen ist ein
neuer Export erforderlich.

Beim Anlegen eines Agenten schlägt der Editor die globale ID aus dem Namen vor. Du kannst sie unter **Einstellungen** anpassen. **Erstellen** speichert sie zusammen mit dem Agenten.

Bei Agenten, Transkriptoren, Datenbanken und Dokumentenablagen kannst du unter
**Bearbeiten → Einstellungen** ganz unten die **globale ID** bearbeiten.
Die Vorgabe entsteht aus dem Titel in kebab-case. Erlaubt sind Kleinbuchstaben
`a–z`, Ziffern, Bindestriche, `/` und `_`. Der Identifier bleibt bei späteren
Titeländerungen stabil. Zukünftige Exporte und Verweise verwenden die gespeicherte
ID.

## Mehrere Objekte als ein Paket herunterladen

1. Öffne die Infoansicht des ersten Objekts und wähle **Zu XRAG-Paket hinzufügen**.
   Wähle ein vorhandenes persönliches Paket aus. Wenn du noch kein Paket hast, führt **XRAG-Paket erstellen** zur Exportseite. Dort gibst du den Paketnamen ein. Kehre nach dem Erstellen zur Infoansicht zurück und wähle dort das Paket aus.
2. Wähle bei Bedarf verbundene Objekte aus, etwa die Dokumentenablage eines Agenten
   und das lokale Modell des zugehörigen Transkriptors. Bestätige mit **Zu XRAG-Paket hinzufügen**.
   Jede gewählte Ressource erhält einen eigenen Eintrag. Weitere Ressourcen und
   lokale Modelle kannst du von ihrer jeweiligen Infoansicht aus ergänzen.
3. Wähle **Paket öffnen** oder gehe zu **Apps → XRAG Import und Export → Export**. Unter **Meine XRAG-Pakete** kannst du die
   Auswahl prüfen und einzelne Einträge entfernen. **Export starten** speichert
   die aktuelle Auswahl als Auftrag. Der Realtime-Dienst erstellt das Archiv
   im Hintergrund, auch wenn du die Seite schließt.
4. Unter **Exporte** siehst du den Status und den Upload-Fortschritt. **Paketerstellung vorgemerkt** kennzeichnet einen neuen Auftrag. Sobald seine Verarbeitung beginnt, erscheint **Paket wird erstellt**. Sobald das Archiv bereitsteht,
   lädt **Herunterladen** alle ausgewählten Ressourcen und Modelldateien als
   **eine `.xrag.tar`-Datei** herunter. Das Ergebnis ist 72 Stunden verfügbar. Über **Export löschen** entfernst du fertige, fehlgeschlagene oder abgebrochene Exporte sofort. Dabei wird auch die zugehörige Archivdatei gelöscht. Dein gespeichertes Paket bleibt erhalten.

Der Export verwendet den aktuellen Stand der Objekte und prüft die Zugriffsrechte
beim Erstellen und beim Abrufen des Downloadlinks. Sind nur einige der Paketeinträge verfügbar, bricht der Export ab. Für ein fertiges Paket genügen die weiterhin bestehenden Zugriffsrechte auf die ausgewählten Objekte. Die Modelldateien sind bereits im Paket enthalten.

Fehlt ein referenzierter Transkriptor, bleibt sein Verweis im Archiv erhalten. Ist seine ursprüngliche globale ID unbekannt, erhält der Verweis eine aus dem vorhandenen Bezeichner abgeleitete ID. Auf der Zielinstanz kann dann eine neue Zuordnung nötig sein. Für [Datenbankverbindungen](#datenbanken-mit-agenten-und-automationen-übertragen) müssen die referenzierte Datenbank und die ausgewählten Tabellen beim Export zugänglich sein.

Wartende und laufende Aufträge kannst du abbrechen. Bei einem Fehler kannst du einen neuen Export des Pakets starten.
Einträge oder ein persönliches Paket zu löschen wirkt sich nur auf die gespeicherte Auswahl aus.

Große XRAG-Pakete bis 200 GiB werden in begrenzten Speicherblöcken übertragen.
Bei installierten Modellen liest der Worker die Dateien einmal für die Prüfsumme im Paketverzeichnis und erneut beim Upload. Er streamt die Daten direkt in das angeforderte Paket. Zusätzlicher dauerhafter Speicher für ein gepacktes Quellmodell ist dafür nicht erforderlich.
Dokumentenablagen und Datenbanken benötigen temporären Plattenplatz für ihre Einzelarchive,
damit deren Prüfsummen vor dem Paketupload feststehen. Dieser Platz muss auf
dem Realtime-Host verfügbar sein. Nach Verbindungsabbrüchen setzt der Upload
bestätigte Blöcke fort. Nach einem Worker-Neustart wird der Auftrag neu aufgebaut;
dabei wird der dann verfügbare Stand der ausgewählten Objekte verwendet. Nach
höchstens fünf Versuchen wird ein wiederholt scheiternder Auftrag als fehlgeschlagen
angezeigt.

Beim Export einer eigenen [Automation](../app/automation.md) kannst du den Agenten, die Dokumentenablagen und die Datenbanken mit auswählen. Die importierende Person wird Eigentümer:in der Automation. Auslöser und Aktivierungszustand bleiben erhalten. Der Agent und die verwendeten Ressourcen müssen mitimportiert werden oder über ihre globale ID bereits
im Zielarbeitsplatz vorhanden sein. Auslöser für Dateien einer einzelnen
Chat- oder Transkriptionssitzung sind nicht übertragbar. Abgelaufene einmalige
Zeitpläne müssen vor dem Export geändert oder deaktiviert werden.

## XRAG importieren

Öffne **Apps → XRAG Import und Export → Import**.

Im Import-Tab:

1. Ziehe eine `.xrag.tar`-Datei in den Uploadbereich oder klicke **Datei auswählen**.
   Während der Übertragung siehst du den Dateinamen und den Upload-Fortschritt. Nach dem Upload öffnet sich die Auswahl unter `/app/xrag/import/[id]`. Während **Inhalt wird geladen …** prüft der Server die Datei im Hintergrund. Du kannst die Adresse später wieder öffnen. Der Reiter **Export** führt zu `/app/xrag/export`.
   Bricht der Upload ab, wähle im selben Browser und Benutzerkonto dieselbe Datei erneut aus. Der Browser kann eine noch gültige Übertragung innerhalb von 24 Stunden fortsetzen.
2. Bei einem XRAG-Paket sind zunächst alle enthaltenen Objekte ausgewählt.
   Sobald die enthaltenen Objekte angezeigt werden, wechselst du oben rechts unter **Optionen → Ansicht** zwischen Kacheln und Tabelle. Unter jeder Karte zeigt der Auswahlbutton ihren Zustand. Die Karten übernehmen die im Paket gespeicherte Objektfarbe. In der Tabelle wählst du über die erste Spalte aus. **Keine auswählen** leert die Auswahl, **Alle auswählen** übernimmt das gesamte Paket. Die Auswahl bleibt beim Ansichtswechsel erhalten. Auch bei einem einzelnen Modell oder Plattformupdate startest du den Import mit **Importieren**.
3. Sind Agenten, Datenbanken, Dokumentenablagen, Transkriptoren oder Automatisierungen ausgewählt, erscheint eine
   gemeinsame **Arbeitsplatz**-Auswahl. Sie gilt für alle ausgewählten Ressourcen.
   Globale Administrator:innen können einen neuen Arbeitsplatz anlegen.
   Reine Modell- und Plattformimporte benötigen keinen Arbeitsplatz.
4. Klicke **Importieren**. Ohne Konflikte startet der Import direkt. Falls Objekte
   bereits vorhanden sind oder mehrere externe Modelle passen, erscheinen die
   erforderlichen Entscheidungen direkt auf der Seite. Gib Ersetzungen ausdrücklich
   frei, wähle die Modellverbindung und klicke erneut **Importieren**.

Nach dem Hochladen wird die Datei geprüft und entpackt. Bei einem XRAG-Paket
bleiben die enthaltenen Einzelarchive für die Auswahl erhalten; das äußere Archiv
wird gelöscht. Einzelne Ressourcen werden bereits entpackt bereitgehalten.
Wenn du die Seite während des Imports neu lädst, zeigt sie den gespeicherten Stand. Die Veröffentlichung und die Installation auf den Geräten laufen nach dem Import weiter.
Nach einem erfolgreichen Import oder einer Fehlermeldung öffnest du mit **Weiterer XRAG Upload** die Dateiauswahl.
Bei einer ungültigen Vorschauauswahl kannst du die Auswahl korrigieren und die Vorschau erneut öffnen. Offene Auswahlen sind ab Fertigstellung der Vorbereitung eine Stunde gültig und werden anschließend vom
Scheduler gelöscht. Innerhalb dieser Frist kannst du die Adresse als hochladende Person erneut öffnen. Die Objektauswahl beginnt wieder mit allen Einträgen. Bestätigst du den Import innerhalb dieser Frist, bleiben die Archive auch während einer längeren Verarbeitung verfügbar.

Nach erfolgreichem Import werden die verbrauchten Ressourcendateien, alle abgewählten Objekte und die temporären Kopien bereinigt. Ausgewählte Modelle und Plattformupdates werden aus der bereits geprüften Datei veröffentlicht. Für diese Veröffentlichung fällt keine zweite Archivkopie an. Bei einer
vorübergehenden Speicherstörung holt der Scheduler die Bereinigung nach.
Installierte Agenten, Transkriptoren, Datenbanken, Dokumentenablagen und Automatisierungen brauchen kein
XRAG-Archiv mehr. Nur Modelle und Update-/Setup-Pakete bleiben als Artefakte
verfügbar. Bei Update-/Setup-Paketen wird nur das neueste erfolgreich veröffentlichte
Paket je Plattform und Architektur behalten; ältere Pakete entfernt die reguläre
Artefakt-Bereinigung. Modelle werden dadurch nicht gelöscht.

Nicht ausgewählte Objekte und deren Dateien werden nicht importiert. Verweise auf
nicht mitimportierte Dokumentenablagen eines Agenten bleiben für einen späteren Import erhalten.
Für [Datenbankverbindungen](#datenbanken-mit-agenten-und-automationen-übertragen) müssen die Ziele bereits beim Import verfügbar sein.
Die Berechtigungsprüfung gilt weiterhin für das gesamte Paket, auch für abgewählte Inhalte.

Arbeitsplatzadministrator:innen dürfen Modelle exportieren und zu Sammelarchiven
zusammenfügen, aber nicht importieren. Enthält ein Import auch nur ein Modell,
Update oder anderes Plattformpaket, wird ihr gesamter Import vor Änderungen
abgewiesen. Globale Administrator:innen dürfen diese Pakete importieren; ihre
Veröffentlichung und Installation laufen anschließend über die vorhandenen Dienste.

Die globale ID verbindet Ressourcen über getrennte Importe hinweg: Importierst
du zuerst die Dokumenten-Ablage und später einen darauf verweisenden Agenten in
denselben Arbeitsplatz, wird die vorhandene Ablage zugeordnet. Konfigurationsänderungen seit der
Importvorschau erfordern eine erneute Prüfung und Bestätigung.

Bei bestätigter Ersetzung bleiben zusätzliche Dateien einer bestehenden Ablage
erhalten; gleichnamige Dateien werden ersetzt. Der Import stellt zuerst die
ausgewählten Inhalte bereit und sichert nur vorhandene Dateien, die ersetzt
werden. Neue Dateien gehen direkt in die Zielablage.
Konfigurationen, Modell-/Plattform-Veröffentlichungsaufträge und Aufträge zur
Dokumentverarbeitung werden erst danach gemeinsam gespeichert. Schlägt der
Import vorher fehl, werden ersetzte Dateien wiederhergestellt und neu
hinzugefügte Dateien entfernt. Konfigurationen bleiben unverändert. Die vorbereiteten
Inhalte werden nach einem fehlgeschlagenen Import ebenfalls gelöscht. Für einen
erneuten Versuch muss die Datei neu hochgeladen werden.

Ein fehlgeschlagener Import erzeugt keinen neuen Eintrag im Versionsverlauf. Die automatische Wiederherstellung nach einem Fehler wird dauerhaft protokolliert. Nach einem Serverabsturz
setzt der Scheduler sie fort. Ist der Dateispeicher vorübergehend nicht erreichbar,
bleibt die Wiederherstellung ausstehend; betroffene Dateipfade sind bis dahin für
Schreibzugriffe gesperrt. Während der kurzen Dateiübernahme können Leser bereits
neue Dateiinhalte sehen: Dateispeicher und Datenbank bilden keine gemeinsame
Lesetransaktion. Dateiänderungen können erst nach erfolgreichem Import Automationen auslösen. Für die Vorbereitung und Sicherung ist zusätzlicher
Speicherplatz erforderlich; Zwischendateien werden automatisch bereinigt.

Ab der Rolle **Bearbeiter:in** kannst du im **Versionsverlauf** der Zielablage eine ersetzte Datei [mit der vorherigen Fassung vergleichen](../app/documents/files.md#zwei-dateiversionen-vergleichen) und bei Bedarf [wiederherstellen](../app/documents/files.md#eine-frühere-version-wiederherstellen). Der Verlauf enthält bis zu 20 frühere Versionen je Datei. Er nennt die Person, die den Import gestartet hat, und gegebenenfalls den ausführenden Agenten.

„Import abgeschlossen.“ bestätigt die Dateiübernahme und das Speichern der
Konfigurationen. Nur bei importierten Dokumentdateien erscheint zusätzlich der
Hinweis auf die Hintergrundverarbeitung. Enthält das Paket extrahierte Texte oder Transkripte, müssen auch die Originaldateien enthalten sein. Die App verwendet vorhandene Texte und Transkripte wieder. Andernfalls verarbeitet sie unterstützte Dateien wie bei gewöhnlichen Uploads. Suchindizes werden anhand der
Ablagen-Konfiguration neu aufgebaut. Fehlende Modelle oder Fehler bei dieser
anschließenden Verarbeitung rollen den bereits abgeschlossenen Import nicht
zurück; die Datei bleibt in der Ablage und ist gegebenenfalls noch nicht durchsuchbar.

Downloadlinks für fertige Pakete und für MCP-Einzelexporte gelten zehn Minuten. Offene Importauswahlen verfallen nach einer
Stunde. Fertige Hintergrundexporte werden nach 72 Stunden bereinigt. Eine Sammeldatei enthält höchstens 1.000 Einzelarchive. Zugangsdaten
und installierungsgebundene MCP-/Websuche-Verbindungen werden nicht übertragen;
konfiguriere benötigte Verbindungen auf der Zielinstanz neu.

### Datenbanken mit Agenten und Automationen übertragen

Einzeln exportierte Agenten und Automationen enthalten nur Verweise auf Datenbanken. Für den [gemeinsamen Export](#mehrere-objekte-als-ein-paket-herunterladen) wählst du in der **Info** eines Objekts **Zu XRAG-Paket hinzufügen → Verbundene Objekte hinzufügen**. Ergänze eigene Automationen über deren Infoansicht. Du brauchst Administrationsrechte im Arbeitsplatz jeder ausgewählten Ressource, auch für einen neuen Downloadlink.

Beim [Import](#xrag-importieren) wählst du die zusammengehörigen Objekte und einen gemeinsamen Zielarbeitsplatz. Alternativ importierst du die Datenbank zuerst. Sie muss im Zielarbeitsplatz unter derselben globalen ID vorhanden sein, wenn du den Agenten oder die Automation importierst. Für einzelne Tabellenfreigaben und Zeilenauslöser muss auch die verknüpfte Tabelle vorhanden sein. Eine gleichnamige neue Tabelle genügt nicht. Fehlt das Ziel, bricht der Import ab.

Der Export umfasst unabhängig von den Freigaben eines Agenten alle Tabellen mit ihren [gemeinsamen Ansichten](../app/databases.md#gemeinsame-ansichten-anlegen), Spalten, Zeilen, Verknüpfungen und gespeicherten Anhängen. Der Import übernimmt die Zuordnung der Ansichten zu den Spalten und die gespeicherte Spalten- und Kartenreihenfolge jedes Kanban-Boards. Verlauf, Zeilensperren und persönliche Tabelleneinstellungen bleiben auf der Quellinstanz. Für alle Datenbanken in einem Paket gelten folgende Grenzen und Zugriffsregeln.

- Tabellendaten und Struktur dürfen als JSON beim Einzelexport und im Sammelpaket insgesamt **64 MiB** belegen. Dasselbe Limit gilt beim Import. Teile zu große Pakete auf und importiere die Datenbanken zuerst. Anhänge zählen separat zum Archivlimit. Während des Imports bleiben vorbereitete Anhänge auch über eine Stunde hinaus reserviert.
- Der Import übernimmt die [Lese- und Schreibregeln](../app/databases.md#den-zeilenzugriff-festlegen) aus dem Archiv. Fehlt in einem älteren Archiv die Einschränkung auf eigene Zeilen oder der Schreibschutz für Bearbeiter:innen, bleibt die jeweilige Einschränkung ausgeschaltet. Unterstützt die Zielinstanz die enthaltenen Regeln noch nicht, lehnt sie den Import ab. Aktualisiere sie in diesem Fall vorab.
- Importierte Zeilen haben keine Eigentümer:innen. Bei **Nur eigene Zeilen** sieht die betroffene Rolle daher keine importierten Zeilen. Andere Regeln können Zugriff gewähren. Konto-IDs in Textfeldern bleiben unverändert. Prüfe, wer dadurch am Ziel Zugriff erhält.
- XRAG passt die Zielzeilen-IDs in Zugriffsfiltern für Verknüpfungen an. Prüfe vor dem Export, ob alle referenzierten Zeilen vorhanden sind. Fehlt eine davon, schlägt die Übertragung fehl.
- [Tabellenfreigaben und Plattformzugriff der Rollen](../agent/edit/rollen.md#datenbank-anbinden) bleiben erhalten. Es gelten die Arbeitsplatzrechte der ausführenden Person am Ziel. Der Import löst keine Zeilenautomationen aus.

**Eine bestätigte Ersetzung überschreibt die gesamte Zieldatenbank einschließlich aller Tabellen, gemeinsamen Ansichten, Zeilen und Anhänge. Der bisherige Änderungsverlauf geht verloren.** Enthält ein älteres Archiv keine gemeinsamen Ansichten, hat die ersetzte Datenbank anschließend nur Tabellenreiter. Sichere vorab den aktuellen Stand mit **XRAG exportieren**. Ist eine Zeile gesperrt oder hat sich die Datenbank seit der Vorschau geändert, warte bis zum Ende der Bearbeitung und prüfe den Import erneut. Die App prüft die Administrationsrechte beim Start und beim Speichern. Fehlen die Rechte, bricht sie die Ersetzung ab. Kontrolliere nach dem Import die Verbindungen bereits vorhandener Agenten und Automationen.

## Paket veröffentlichen

1. Prüfe Quelle, Zielversion und benötigte Dienste des Pakets. Setup-Pakete können Programme auf den Maschinen ausführen.
2. Öffne **Einstellungen → XRAG hochladen** als globale:r Administrator:in.
3. Ziehe die `.xrag.tar`-Datei in den Uploadbereich oder wähle **Hochladen**. Du kannst mehrere Dateien auswählen; sie werden nacheinander übertragen.
4. Warte auf den Veröffentlichungsstatus. Nach der Übertragung wird das Paket geprüft. Dafür muss das Browserfenster nicht geöffnet bleiben.
5. Prüfe die Installation auf den betreffenden Maschinen mit `npx schornai service logs --follow` oder in der Mac-App.

Eine abgeschlossene Übertragung bedeutet noch nicht, dass das Paket veröffentlicht
oder auf den Maschinen installiert ist. Der Uploadbereich zeigt den Status der
Veröffentlichung. Die letzten 100 Aufträge werden für bis zu 72 Stunden in diesem
Browser und Benutzerkonto gespeichert und nach einem Neuladen erneut abgefragt.
Bei deaktiviertem Browserspeicher gilt das nur für die geöffnete Seite.

Die Veröffentlichung akzeptiert Archive bis 200 GiB. Niedrigere Limits der
jeweiligen Storage-Installation gelten zusätzlich. Unter
[Cluster → Artefakte](../artifacts/index.md) kannst du veröffentlichte Dateien
prüfen und löschen. Bereits gelöschter Paketinhalt kann nicht erneut
veröffentlicht werden; erstelle bei Bedarf ein neues Paket.

### Upload fortsetzen

Wähle nach einem Abbruch dieselbe lokale Datei erneut aus. Der Browser kann die
Übertragung innerhalb von 24 Stunden fortsetzen, wenn Benutzerkonto, Dateiname,
Änderungsdatum und Dateigröße übereinstimmen. Ist die Uploadsitzung abgelaufen oder
der Browserspeicher gelöscht, beginnt die Übertragung neu.

Ein Veröffentlichungsauftrag läuft auch nach dem Schließen des Browsers oder
einem Serverneustart weiter. Vorübergehende Fehler werden bis zu fünfmal
bearbeitet. Bei einer endgültig fehlgeschlagenen Veröffentlichung prüfst du das
Paket und lädst es erneut hoch.

## Installation und Empfänger

Der Service gleicht den Katalog beim Start, nach Wiederverbindungen und bei
Änderungen ab. Mit `npx schornai service sync` kannst du den Abgleich manuell
anstoßen. Fehlgeschlagene Installationen werden mit wachsendem Abstand bis maximal
60 Sekunden erneut versucht. Bereits erfolgreich installierte Pakete werden nicht
erneut installiert.

| Pakettyp                     | Empfänger                                                  |
| ---------------------------- | ---------------------------------------------------------- |
| Setup/Update                 | Service-Instanzen mit passender Plattform und Architektur. |
| MLX-Whisper-Modell           | Maschinen mit `transcriber-mlx`.                           |
| Ollama-Modell                | Maschinen mit `ollama`.                                    |
| Allgemeine Dateien (`files`) | Maschinen mit einem in `targets` genannten Dienst.         |

XRAG-Pakete für Zertifikate (`certificate`) und Site-URLs (`site_url`) werden
nicht mehr akzeptiert. Bereits veröffentlichte Pakete dieser Typen werden von
Services ignoriert.

Allgemeine Dateien werden unter `~/.aibox/assets/<name>/<Prüfsumme>/` abgelegt und
nicht ausgeführt. Die in `config.json` ausgewählten Dienste müssen vom Service
unterstützt werden.

Wähle ein veröffentlichtes Modell anschließend im Agenten, Transkriptor oder
Suchindex aus. Transcriber erhalten Aufträge erst, wenn die benötigten Gewichte
und die Konfiguration lokal vorhanden sind. Ein entfernter Ollama-Dienst kann
über `endpoints.ollama` angebunden werden. Nach der Installation meldet der Service die Änderung mit seinem Freigabetoken an Core. Wenn die Meldung fehlschlägt oder du selbst Modelle installierst, wähle **Ollama-Modelle aktualisieren** in der [Modellverwaltung](models.md). Ein Neustart ist nicht erforderlich.

Neue Modellpakete behalten den Ollama-Namen samt Tag. Ältere Archive mit der bisherigen Registry-Kennung bleiben lesbar. Ein bereits vorhandener gleichnamiger Tag mit abweichendem Inhalt verhindert die Übernahme. Prüfe den Bestand, bevor du einen Tag für einen Versionswechsel entfernst. Für die lokale Installation braucht die Maschine einen [überprüfbaren Modellordner](../box-admin/index.md#ollama-auf-dem-mac).

### Setup-Updates

Ein Setup-Paket ist eine `.xrag.tar`-Datei. Der Service installiert das zuletzt
veröffentlichte passende Setup für seine Plattform und Architektur. Dabei werden
die ausgewählten Dienste vorübergehend pausiert. Ein Rechnerneustart oder `sudo`
ist nicht erforderlich.

Setup-Updates laufen ausschließlich vorwärts. Nach einem Abbruch kann derselbe
Release erneut versucht werden; eine ältere Veröffentlichung wird nicht als
Ersatz installiert. Überholte Setup-Archive werden auf dem Server automatisch
entfernt. Pro Plattform und Architektur bleibt der aktuelle Release erhalten.
Modelle und andere Datenpakete werden dadurch nicht gelöscht.

Bei einer manuellen Installation werden die entpackten Laufzeitverzeichnisse
verbraucht. Entpacke das Archiv für einen erneuten Installationsversuch nochmals.
Eine unter `~/Applications` vorhandene optionale Mac-App wird ebenfalls
aktualisiert. Weitere Hinweise findest du in der
[Betriebsanleitung](../box-admin/index.md).

## Freigabe konfigurieren

In der privaten Umgebung der Web-App, des Realtime-Dienstes und jeder beziehenden
Maschine muss derselbe `SERVICE_API_TOKEN` mit mindestens 32 Zeichen stehen.
`sharing.url` in der Maschinenkonfiguration zeigt auf die Web-App. Verwende TLS
und vertraute Zertifikate für entfernte Rechner.

Der Token erlaubt das Lesen des Katalogs und der veröffentlichten Dateien sowie
Statusmeldungen des Services. Er erlaubt keine administrativen Änderungen. Ein
Transcriber benötigt daneben seine gesonderten Betriebszugangsdaten.

## Speicher und Wiederaufnahme auf Maschinen

Unterbrochene Downloads werden fortgesetzt und nach Abschluss anhand ihrer
Prüfsumme kontrolliert. Beschädigte Dateien werden verworfen. Zwei Minuten ohne
Datenfortschritt brechen einen Transfer ab; für einen laufenden Download gibt es
kein festes Stundenlimit.

Der mitgelieferte Web-Proxy und das Storage-Gateway leiten die Übertragungen
ohne temporäre Dateipuffer weiter. Ihre Inaktivitätslimits betragen zwei Minuten.
Zusätzlich vorgeschaltete Proxys müssen Streaming und ausreichend lange
Inaktivitätslimits ebenfalls unterstützen. Uploads erfolgen in 6-MiB-Abschnitten.

Der Service prüft den freien Speicher vor Download und Entpacken. Beim Start und
vor dem Abgleich entfernt er verwaiste Arbeitsverzeichnisse und abgelaufene
Teildownloads. Bei Platzbedarf werden ältere Teildownloads zuerst entfernt.
Installierte Nutzdaten und die Datenbank bleiben erhalten. Unterbrochene
Verzeichniswechsel werden vor dem Start der Dienste repariert.

Im optionalen Abschnitt `artifacts` der `config.json` kannst du die Grenzen
anpassen:

| Einstellung         | Standard               | Bedeutung                                                |
| ------------------- | ---------------------- | -------------------------------------------------------- |
| `maxCacheBytes`     | 536870912000 (500 GiB) | Obergrenze für Downloads und reservierten Arbeitsbedarf. |
| `minFreeBytes`      | 5368709120 (5 GiB)     | Freie Reserve auf dem Dateisystem.                       |
| `maxExtractedBytes` | 429496729600 (400 GiB) | Maximale entpackte Nutzdaten pro Archiv.                 |
| `maxEntries`        | 1000000                | Maximale Zahl der Archiveinträge.                        |
| `retentionHours`    | 72                     | Aufbewahrung ungenutzter Teildownloads in Stunden.       |
| `idleTimeoutMs`     | 120000                 | Zeit ohne Downloadfortschritt in Millisekunden.          |

Ein neuer Upload kann eine Stunde lang zur Vorbereitung geöffnet werden. Die Vorbereitung kann bis zu 24 Stunden dauern. Fertige Auswahlen werden eine Stunde nach ihrer Erstellung bereinigt. Für verwaiste Arbeitsdateien und unverarbeitete Originale gilt eine Bereinigungsfrist von 72 Stunden.
Andere ungenutzte Artefakt-Uploads und Arbeitsdateien verfallen nach 72 Stunden. Aktive Veröffentlichungsaufträge und benötigte veröffentlichte Dateien
bleiben erhalten. Fehlgeschlagene Löschungen werden erneut versucht.

## Fehler untersuchen

Notiere Paketname, Zeitpunkt und Fehlermeldung. Prüfe
`~/.aibox/logs/service.log` und für Setup-Ausgaben
`~/.aibox/logs/update/log_<Zeitstempel>.txt`. Der lokale Installationsstatus steht
in `~/.aibox/service-artifacts.json`.

Eine Prüfsumme bestätigt die Unverändertheit einer Datei, nicht die
Vertrauenswürdigkeit ihres Herausgebers. Sichere Daten und Konfiguration vor
Updates. Siehe [Sicherheit und Betrieb](../hilfe/sicherheit-und-betrieb.md).

## Zugehörige MCP-Werkzeuge

- `platform_xrag_upload_url` erstellt eine Uploadadresse für eine eigene XRAG-Datei. Mindeststufe **Arbeitsplatzadministrator:in**. Für Dateien über 6 MiB übergibst du `resumable` an einen TUS-Client. Es enthält den Endpunkt, die Blockgröße von 6 MiB, den Signatur-Header und die Objektmetadaten. Bei einer Unterbrechung setzt der Client den Upload an der zuletzt bestätigten Position fort. Läuft die Signatur ab, rufe das Werkzeug mit demselben `path` auf und verwende die neue Signatur für die bestehende TUS-Sitzung. Bis einschließlich 6 MiB kannst du die Datei auch per HTTP PUT an `url` senden. Verwende den zurückgegebenen `path` für die Importvorschau.
- `platform_xrag_preview`: Gesamtes Paket und Ziel prüfen; liefert Prüfsumme und Revisionen bestehender Objekte. Mindeststufe: **Arbeitsplatzadministrator:in**; neue Arbeitsplätze und Plattforminhalte erfordern globale Rechte und entsprechende Zugriffsstufe.
- `platform_xrag_import`: Ressourcen in einen administrierten bestehenden Arbeitsplatz importieren. Mindeststufe: **Arbeitsplatzadministrator:in**. Modelle und Plattforminhalte werden vollständig abgewiesen, auch bei globalen Administrator:innen.
- `platform_xrag_import_admin`: Auch Modell-/Plattforminhalte importieren und optional einen Arbeitsplatz anlegen. Mindeststufe: **Globale:r Administrator:in**. Schorn.ai-Agenten benötigen für beide Importwerkzeuge eine Bestätigung, da Pakete aktive Automationen enthalten können. Beide Importwerkzeuge benötigen die Prüfsumme der Vorschau und ausdrücklich bestätigte Revisionen für Ersetzungen; Dateien werden vor dem gemeinsamen Abschluss mit dauerhafter Wiederherstellung übernommen; die Dokumentverarbeitung bleibt asynchron. Der Rückgabewert `documentFileCount` kennzeichnet importierte Dokumentdateien. Die Bereinigung entfernt abgewählte Inhalte. Erfolgreich importierte Modell- und Plattformpakete bleiben am bisherigen Speicherort als Artefakte erhalten.
- `platform_xrag_export` exportiert ein Objekt. Bei [Datenbanken](#datenbanken-mit-agenten-und-automationen-übertragen) enthält der Export auch gemeinsame Ansichten, private Zeilen und Anhänge. Die Kontozuordnung der Zeilen bleibt auf der Quellinstanz. Mit `includeModels: true` enthält der Download auch direkt verwendete lokale Modellarchive. Externe Modelle bleiben Verweise auf Anbieter und Modellkennung. Mindeststufe **Arbeitsplatzadministrator:in** mit Administratorrechten im Arbeitsplatz des Objekts. Für lokale Modelle genügen die installierten Dateien auf dem Core-Host. Alternativ kann der Export ein veröffentlichtes Archiv verwenden.
- `platform_xrag_identity_get` / `platform_xrag_identity_set` lesen bzw. initialisieren die globale Ressourcen-ID oder ändern sie nach Prüfung der bisherigen ID. Mindeststufe **Arbeitsplatzadministrator:in** mit Administratorrechten im Arbeitsplatz des Objekts. Gilt für Agenten, Transkriptoren, Datenbanken, Dokumentenablagen und eigene Automatisierungen.

- `platform_asset_upload`: Profilbild, Logo oder XRAG-Paket bis 10 MiB hochladen. Mindeststufe: **Benutzer:in**.
- `platform_asset_upload_url`: Uploadadresse für Profilbild, Logo oder XRAG-Paket erhalten. Mindeststufe: **Benutzer:in**.
- `platform_artifact_publish`: Veröffentlichung eines hochgeladenen XRAG-Pakets einreihen; liefert eine Auftrags-ID. Mindeststufe: **Globale:r Administrator:in**.
- `platform_artifact_publication_get`: Mit dieser Auftrags-ID den Status (`queued`, `processing`, `published`, `error`) und nach Veröffentlichung die Artefakt-Prüfsumme abfragen. Mindeststufe: **Globale:r Administrator:in**. Bestätigt keine Installation auf Maschinen.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die
betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen,
besondere Grenzen und der vollständige Werkzeugkatalog stehen unter
[Plattformzugriff](../agent/edit/plattformzugriff.md).

- `platform_xrag_saved_package_list`, `platform_xrag_saved_package_create`: Eigene gespeicherte XRAG-Pakete auflisten bzw. anlegen. Mindeststufe: **Arbeitsplatzadministrator:in**.
- `platform_xrag_saved_package_add`, `platform_xrag_saved_package_remove`: Ein Objekt samt ausdrücklich ausgewählten verbundenen Objekten atomar zur eigenen Auswahl hinzufügen bzw. einen Eintrag daraus entfernen. Mindeststufe: **Arbeitsplatzadministrator:in**; Hinzufügen erfordert Zugriff auf das Modell bzw. Administratorrechte im Arbeitsplatz des Objekts.
- `platform_xrag_saved_package_delete`: Eigenes XRAG-Paket löschen, ohne Quellobjekte zu löschen. Mindeststufe: **Arbeitsplatzadministrator:in**.
- `platform_xrag_saved_package_export`: Eigenes XRAG-Paket als dauerhaften Hintergrundexport starten; liefert die Auftrags-ID. Mindeststufe: **Arbeitsplatzadministrator:in**, aktuelle Berechtigungen für jedes enthaltene Objekt erforderlich. Maximal 1000 Einträge und 200 GiB Gesamtarchiv; die Modelldateien müssen auf dem Core-Host lesbar sein oder als veröffentlichtes Archiv vorliegen.

- `platform_xrag_related_objects` listet bis zu 999 verbundene Agenten, Datenbanken, Dokumentenablagen, Transkriptoren und lokale Modelle einschließlich weiterer Verknüpfungen auf. Mindeststufe **Arbeitsplatzadministrator:in** mit Administratorrechten im Quellarbeitsplatz und in jedem angebotenen Ressourcenarbeitsplatz. Beim Hinzufügen werden Verbindung und Berechtigung erneut geprüft.

Für [Datenbanken](#datenbanken-mit-agenten-und-automationen-übertragen) verwenden `platform_xrag_export`, `platform_xrag_identity_get`, `platform_xrag_identity_set`, `platform_xrag_related_objects` und die Paketauswahl `kind: "database"` mit der lokalen `id` aus `platform_databases_list`. Wenn du beim Import das Ersetzen bestätigst, wird die gesamte Datenbank überschrieben und der bisherige Verlauf gelöscht.

Agentenrollen mit direkter Tabellenfreigabe können über diese Werkzeuge keine ganzen Datenbanken exportieren, ihre globale ID verwalten oder sie zu Paketen hinzufügen. Weil gespeicherte Pakete vollständige Datenbanken enthalten können, erfordern `platform_xrag_saved_package_export` und `platform_xrag_export_download` bei solchen Rollen deine Bestätigung.

Die Werkzeuge `platform_xrag_preview`, `platform_xrag_import` und `platform_xrag_import_admin` verwenden dieselbe externe Modellzuordnung. Die Vorschau liefert `externalModels` mit möglichen Zielmodellen. Bei mehreren Treffern muss die Auswahl ausdrücklich erfolgen und als `modelSelections` (Quell-Identifier → Ziel-Identifier) übergeben werden. Ein fehlendes Modell blockiert den Import nicht; ungültige oder inzwischen veränderte Auswahlen werden abgewiesen. Die erforderlichen Zugriffsstufen und Arbeitsplatzberechtigungen bleiben unverändert.

- `platform_xrag_inspect`: Paketinhalt vor Auswahl eines Arbeitsplatzes anzeigen. Mindeststufe: **Arbeitsplatzadministrator:in**; Zugriff auf den eigenen Upload und Berechtigung für den gesamten Paketinhalt. Liefert `isCollection`, Namen, Typen, hinterlegte Farben und Symbole, Größen, `needsWorkspace` und unveränderliche `archiveId`-Werte, keine vollständigen Konfigurationen.

`platform_xrag_preview`, `platform_xrag_import` und `platform_xrag_import_admin` akzeptieren `selectedEntries` mit diesen Archiv-IDs. Ohne Angabe wird das gesamte Paket verarbeitet. Für ausgewählte Ressourcen ist `target` erforderlich; bei reinen Modell-/Plattformimporten kann es entfallen. Die bisherigen Zugriffsstufen gelten auch für abgewählte Paketinhalte.

- `platform_xrag_import_status` zeigt den Prüf- und Importstatus einer eigenen Upload-ID. Mindeststufe **Arbeitsplatzadministrator:in**. Bei `platform_xrag_inspect` reiht `background: true` die Prüfung ein. Sobald der Status `ready` lautet, liefert der normale Prüfaufruf die Objektauswahl. Der Status `committed` bestätigt die Übernahme des Imports. Die Geräteinstallation hat einen eigenen Status.
- `platform_file_history` listet die Versionen einer Datei am angegebenen Pfad in der Zielablage auf. `platform_file_compare` liefert die Texte zweier Versionen bis 1 MiB je Stand. Mit `platform_file_restore` stellst du eine Version über ihre Eintrags-ID wieder her. Alle drei Werkzeuge erfordern mindestens die Stufe **Bearbeiter:in** und Schreibrechte in der Zielablage. Andere importierte Objekte und Einstellungen bleiben unverändert.
- `platform_xrag_transfer_list`: Eigene temporäre XRAG-Dateien aus aktuellen und früheren Besuchen mit Upload-ID und Dateigröße in Byte (oder `null`, wenn unbekannt) auflisten. Mindeststufe: **Arbeitsplatzadministrator:in**, nur eigene Dateien.
- `platform_xrag_transfer_delete`: Eine eigene temporäre XRAG-Datei löschen. Mindeststufe: **Arbeitsplatzadministrator:in**, genaue Eigentümerprüfung. Solange die Prüfung oder der Import läuft, bleibt der Upload bis zum Abschluss reserviert. Bereits importierte Objekte und veröffentlichte Pakete bleiben erhalten.

- `platform_xrag_export_jobs`: Eigene Exportaufträge und Upload-Fortschritt auflisten. Mindeststufe: **Arbeitsplatzadministrator:in**. Fertige Ergebnisse und Auftragsverlauf sind 72 Stunden verfügbar.
- `platform_xrag_export_delete` löscht einen eigenen fertigen, fehlgeschlagenen oder abgebrochenen Export samt vorhandener Archivdatei. Mindeststufe **Arbeitsplatzadministrator:in** mit aktuellen Administratorrechten in mindestens einem Arbeitsplatz.
- `platform_xrag_export_cancel`: Eigenen wartenden oder laufenden Export abbrechen. Mindeststufe: **Arbeitsplatzadministrator:in**. Der Worker stoppt spätestens bei der nächsten Besitzprüfung; Quellobjekte bleiben erhalten.
- `platform_xrag_export_download`: Frischen Downloadlink für einen eigenen fertigen Export abrufen. Mindeststufe: **Arbeitsplatzadministrator:in** und weiterhin Exportberechtigung für die Quellen. Link gilt zehn Minuten; abgelaufene oder fehlgeschlagene Exporte sind nicht verfügbar.

`platform_xrag_export`, `platform_xrag_related_objects` und
`platform_xrag_saved_package_add` unterstützen auch `kind: "automation"`. Es gelten
dieselben Arbeitsplatzadministratorrechte; exportiert werden ausschließlich eigene
Automatisierungen. Die Importwerkzeuge übernehmen sie atomar mit den übrigen
Objekten und verhindern beim Überschreiben die Übernahme fremder Automatisierungen.

Bei automatisch erkannten Ollama-Modellen erfordern `platform_xrag_export`, `platform_xrag_related_objects` und `platform_xrag_saved_package_add` für die Modellgewichte globale Administratorrechte und die Stufe **Globale Administration**. `platform_local_models_refresh` aktualisiert mit denselben Rechten die Modellliste. Die Installationsmeldung des Maschinendienstes ist ein interner Vorgang und kann über MCP keine Modelldateien schreiben.
