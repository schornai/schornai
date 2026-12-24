---
title: "Bildverzeichnis und Herkunft"
description: "Nachvollziehbare Herkunft der lokal eingebundenen Dokumentationsbilder."
lang: de
meta:
  app_urls: []
  required_role: "Keine."
  role_scope: "Dokumentation"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-12-24"
  source_files:
    [
      "tests/visual/storybook.visual.spec.mjs",
      "tests/visual/playwright.config.mjs",
      "apps/web/.storybook/context-fixtures.ts",
      "apps/web/.storybook/storage-html-preview-fixtures.ts",
      "apps/web/stories/(main)/app/databases/[databaseId]/DatabaseFilters.stories.tsx",
      "apps/web/stories/(main)/app/databases/[databaseId]/DatabaseGrid.stories.tsx",
      "apps/web/stories/(main)/app/databases/[databaseId]/DatabaseView.stories.tsx",
      "apps/web/stories/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryEditorSettingsHtmlPreview.DocumentRepositoryEditorSettingsHtmlPreview.stories.tsx",
      "apps/web/stories/(main)/app/documents/[documentRepositoryId]/files/_components/File.File.stories.tsx",
      "apps/web/stories/_components/StorageHistoryDialog.StorageFileHistory.stories.tsx",
      "apps/web/stories/_components/StorageHtmlSdkApproval.StorageHtmlSdkApproval.stories.tsx",
      "apps/web/stories/_components/StorageHtmlSdkLog.StorageHtmlSdkLog.stories.tsx",
      "apps/web/stories/_components/StorageVersionDiff.StorageVersionDiff.stories.tsx",
    ]
---

# Bildverzeichnis und Herkunft

Die Abbildungen zeigen die deutsche Oberfläche im hellen Modus mit Beispieldaten aus dem lokalen Storybook. Die Bildausschnitte zeigen die beschriebenen Bedienelemente mit einem kleinen Rand.

Die Aufnahmen der Filmtabelle, der Vorstellungen, des Zeilenzugriffs und des Filterdialogs entstanden am 24. Dezember 2026 in Chromium unter Linux ARM64. Die weiteren Datenbankabbildungen einschließlich Zeilenereignissen und XRAG-Ersetzung stammen vom 19. und 20. Dezember 2026. Im selben System entstanden die Aufnahmen der Einstellungen für die HTML-Vorschau, der Dateioptionen und des Papierkorbs am 20. Dezember sowie der HTML-Datei, ihres Quelltexts, der SDK-Freigabe und des SDK-Protokolls am 21. Dezember 2026, jeweils mit zweifacher Pixeldichte. Die Abbildungen zum Versionsverlauf und Versionsvergleich stammen vom 21. Dezember 2026 aus demselben System. Die übrigen schorn.ai-Abbildungen stammen vom 15. Dezember 2026 aus Chromium auf macOS mit zweifacher Pixeldichte.

Die Aufnahmen der HTML-Vorschau, des Quelltexteditors, des Versionsvergleichs und der SDK-Dialoge verwenden eine Aufgabenliste als Beispieldaten. Die beiden Freigabedialoge zeigen dieselbe Story mit unterschiedlichen Anfragen.

Namen wie „Beispiel“, unbekannte Modelle und Uploadstände stammen aus den Testdaten. Verwende bei der Einrichtung die URLs, Modelle und Arbeitsplätze deiner eigenen Instanz.

| Abbildung                                                              | Story-ID                                                                                           | Gezeigter Zustand                                                    |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [ablage-html-vorschau.png](../assets/ablage-html-vorschau.png)         | `web-main-app-documents-documentrepositoryid-documentrepositoryeditorsettingshtmlpreview--default` | Vorschau eingeschaltet, vorgeschlagene Startdateien beibehalten.     |
| [ablage-suchindex.png](../assets/ablage-suchindex.png)                 | `web-main-app-documents-documentrepositoryid-documentrepositoryeditorfeaturesindex--default`       | Schlüsselwortsuche, semantische Suche und Embedding-Modell.          |
| [agent-ablagen.png](../assets/agent-ablagen.png)                       | `web-main-agent-agenteditorroledocumentrepositorymounts--default`                                  | Pfade und Berechtigungen einer eingebundenen Dokumentenablage.       |
| [agent-editor.png](../assets/agent-editor.png)                         | `web-main-agent-agenteditor--mode-update`                                                          | Bestehender Agent im Reiter Übersicht.                               |
| [agent-mcp.png](../assets/agent-mcp.png)                               | `web-main-agent-agenteditorrolemcps--o-auth-opened`                                                | Beispieladresse und aufgeklappte Auswahl der OAuth-App.              |
| [agent-modell.png](../assets/agent-modell.png)                         | `web-main-agent-agenteditorsettingsmodel--default`                                                 | Modell und Einstellung für das Nachdenken.                           |
| [agent-rollen.png](../assets/agent-rollen.png)                         | `web-main-agent-agenteditorroles--default`                                                         | Übersicht einer Rolle mit Werkzeugen.                                |
| [agent-unterstuetzung.png](../assets/agent-unterstuetzung.png)         | `web-main-agent-agenteditordocs--default`                                                          | Nachrichtenvorschlag und Dokumentationsfeld.                         |
| [agent-web.png](../assets/agent-web.png)                               | `web-main-agent-agenteditorrolewebaccess--fetch-whitelist`                                         | Web Fetch mit erlaubten Domains und deaktivierter Websuche.          |
| [agenten.png](../assets/agenten.png)                                   | `web-main-agent-agentlist--view-table`                                                             | Agenten in der Tabellenansicht.                                      |
| [anmeldung.png](../assets/anmeldung.png)                               | `web-signin-passwordsignin--default`                                                               | E-Mail-Anmeldung.                                                    |
| [arbeitsplatz-anlegen.png](../assets/arbeitsplatz-anlegen.png)         | `web-settings-settings-workspace-workspacecreator--default`                                        | Formular für einen neuen Arbeitsplatz.                               |
| [arbeitsplatz-sso.png](../assets/arbeitsplatz-sso.png)                 | `web-settings-settings-workspace-workspaceeditorssomappings--default`                              | SSO-Gruppen für Benutzer:innen, Bearbeiter:innen und die Verwaltung. |
| [arbeitsplatz.png](../assets/arbeitsplatz.png)                         | `web-main-workspace-workspacecard--default`                                                        | Arbeitsplatzkarte in Steingrau.                                      |
| [aufgaben.png](../assets/aufgaben.png)                                 | `web-settings-tasks-tasktable--default`                                                            | Leerer Aufgabenstapel.                                               |
| [aufnahme.png](../assets/aufnahme.png)                                 | `web-audiorecorder--preview`                                                                       | Vorschau einer fertigen Aufnahme.                                    |
| [automation-datenbank.png](../assets/automation-datenbank.png)         | `web-main-app-automation-automationeditor--database`                                               | Datenbank mit drei aktivierten Zeilenereignissen.                    |
| [benutzerliste.png](../assets/benutzerliste.png)                       | `web-settings-settings-user-userlist--default`                                                     | Anmeldeverfahren und letzte Anmeldung.                               |
| [berechtigungen.png](../assets/berechtigungen.png)                     | `web-settings-settings-user-userid-usereditpermissionlisttable--default`                           | Arbeitsplatz mit ausgewählter Berechtigung.                          |
| [chat-eingabe.png](../assets/chat-eingabe.png)                         | `web-main-agent-agentid-activityid-chatcomposemessage--message-paused`                             | Eingabefeld mit pausierter Nachricht.                                |
| [chat-freigabe.png](../assets/chat-freigabe.png)                       | `web-main-agent-agentid-activityid-chattoolapprovalstoragewritefile--opened`                       | Schreibfreigabe mit aufgeklapptem Dokumentinhalt.                    |
| [chat-sprachnachricht.png](../assets/chat-sprachnachricht.png)         | `web-chat-voicemessageplayer--transcript`                                                          | Sprachnachricht mit geöffnetem Transkript.                           |
| [chat-stapel.png](../assets/chat-stapel.png)                           | `web-main-agent-agentid-activityid-chatcomposemessagebatch--default`                               | Stapel mit einer Nachricht.                                          |
| [chat-websuche.png](../assets/chat-websuche.png)                       | `web-main-agent-agentid-activityid-chatmessageparttoolwebsearch--search`                           | Abgeschlossene Suche mit eingeblendeter Quelle.                      |
| [datei-html-vorschau.png](../assets/datei-html-vorschau.png)           | `web-main-app-documents-documentrepositoryid-files-file--html`                                     | Vorschau von Aufgaben/index.html mit der Aufgabenübersicht.          |
| [datei-optionen.png](../assets/datei-optionen.png)                     | `web-storageviewoptionsdropdown--repository-menu-opened`                                           | Optionsmenü der Ablage mit Papierkorb.                               |
| [datei-papierkorb.png](../assets/datei-papierkorb.png)                 | `web-storagehistorydialog--trash`                                                                  | Papierkorb mit Pfad und Frist zur Wiederherstellung.                 |
| [datei-quelltexteditor.png](../assets/datei-quelltexteditor.png)       | `web-main-app-documents-documentrepositoryid-files-file--source`                                   | Ungespeicherte Änderung in index.html von 12 auf 13 Aufgaben.        |
| [datei-sdk-freigabe.png](../assets/datei-sdk-freigabe.png)             | `web-storagehtmlsdkapproval--default`                                                              | Rückfrage vor dem Anlegen einer Datei über das SDK.                  |
| [datei-sdk-zeile.png](../assets/datei-sdk-zeile.png)                   | `web-storagehtmlsdkapproval--default`                                                              | Vorschau vor dem Abhaken einer Aufgabe.                              |
| [datei-sdk-protokoll.png](../assets/datei-sdk-protokoll.png)           | `web-storagehtmlsdklog--details`                                                                   | Gespeicherte Änderung des Feldes „Erledigt“ im SDK-Protokoll.        |
| [datei-vergleich.png](../assets/datei-vergleich.png)                   | `web-storageversiondiff--default`                                                                  | Quelltextvergleich zweier Versionen einer HTML-Startdatei.           |
| [datei-versionen.png](../assets/datei-versionen.png)                   | `web-storagefilehistory--default`                                                                  | Versionsverlauf mit Vergleichen und Wiederherstellen.                |
| [dateien.png](../assets/dateien.png)                                   | `web-storageview--success`                                                                         | Hauptverzeichnis während eines Uploads.                              |
| [farbpalette.png](../assets/farbpalette.png)                           | `web-appcolorpicker--default`                                                                      | Standardpalette mit Steingrau als Auswahl.                           |
| [farbvorschau.png](../assets/farbvorschau.png)                         | `web-settings-settings-theme-themecoloreditor--cobalt`                                             | Kobaltblau mit RGB-Farbwahl und Regler für die Deckkraft.            |
| [datenbank-agent.png](../assets/datenbank-agent.png)                   | `web-main-agent-agenteditorroledatabasemounts--tables`                                             | Unterschiedliche Berechtigungen pro Tabelle.                         |
| [datenbank-beginn.png](../assets/datenbank-beginn.png)                 | `web-main-app-databases-databaseid-databasegrid--linked-date`                                      | Verknüpfte Datums- und Uhrzeitspalten.                               |
| [datenbank-filter.png](../assets/datenbank-filter.png)                 | `web-main-app-databases-databaseid-databasefilters--multiple`                                      | Filter für Dramen oder Abenteuerfilme mit mindestens vier Sternen.   |
| [datenbank-schreibschutz.png](../assets/datenbank-schreibschutz.png)   | `web-main-app-databases-databaseid-databaserowaccess--custom`                                      | Getrennte Leseregeln und ein Schreibfilter für Teamnotizen.          |
| [datenbank-tabelle.png](../assets/datenbank-tabelle.png)               | `web-main-app-databases-databaseid-databaseview--default`                                          | Filmtagebuch mit Tabellenreitern und Zeilensperre.                   |
| [datenbank-zeilenzugriff.png](../assets/datenbank-zeilenzugriff.png)   | `web-main-app-databases-databaseid-databaseview--own-rows-only`                                    | Eingeschränkte Tabelle aus Sicht der Administration.                 |
| [datenbank-verlauf.png](../assets/datenbank-verlauf.png)               | `web-main-app-databases-databaseid-databasehistory--editor`                                        | Tabellenverlauf mit Bearbeiter:innen, Agent und Rücknahme.           |
| [favoriten.png](../assets/favoriten.png)                               | `web-main-dashboardfavorites--default`                                                             | Karte eines favorisierten Agenten.                                   |
| [feedback.png](../assets/feedback.png)                                 | `web-feedback-errorlogs--populated`                                                                | Auswahl der Fehlermeldungen für das Feedback.                        |
| [navigation.png](../assets/navigation.png)                             | `web-main-sidebar--default`                                                                        | Aktionsmenü des favorisierten Agenten „Beispiel“ geöffnet.           |
| [passwort-zuruecksetzen.png](../assets/passwort-zuruecksetzen.png)     | `web-signin-resetpassword--default`                                                                | Passwortwechsel mit Reset-Schlüssel.                                 |
| [profil.png](../assets/profil.png)                                     | `web-settings-editoravatar--default`                                                               | Avatar mit Aktionen zum Hochladen und Entfernen.                     |
| [settings-connections.png](../assets/settings-connections.png)         | `web-settings-settings-connections-connectionsmanager--default`                                    | Liste der zentralen Verbindungen.                                    |
| [settings-connections-new.png](../assets/settings-connections-new.png) | `web-settings-settings-connections-connectiontypeselection--default`                               | Auswahl des Verbindungstyps.                                         |
| [sso-anbieter.png](../assets/sso-anbieter.png)                         | `web-settings-settings-sso-addssoprovider--dialog-opened`                                          | Geöffneter Dialog zum Hinzufügen eines SAML-Anbieters.               |
| [sso-attribute.png](../assets/sso-attribute.png)                       | `web-settings-settings-sso-editsamlattributemapping--default`                                      | Attributzuordnungen für ein Benutzerprofil.                          |
| [transkript-bearbeiten.png](../assets/transkript-bearbeiten.png)       | `web-transcription-transcriptionsegmenteditor--default`                                            | Abschnitt im Bearbeitungsmodus.                                      |
| [transkription.png](../assets/transkription.png)                       | `web-transcription-storagefilepreviewtranscription--file-content-segments-multiple`                | Mehrere Abschnitte mit Wiedergabesteuerung.                          |
| [transkriptor-prompt.png](../assets/transkriptor-prompt.png)           | `web-main-app-transcribe-transcriberid-transcribereditorprompt--project-terms`                     | Prompt mit Fachbegriffen für eine Projektbesprechung.                |
| [transkriptoren.png](../assets/transkriptoren.png)                     | `web-main-app-transcribe-transcriberlist--view-table`                                              | Transkriptoren in der Tabellenansicht.                               |
| [verlauf.png](../assets/verlauf.png)                                   | `web-main-activity-activitylisttable--default`                                                     | Verlauf mit Zeitangaben und Status.                                  |
| [volltextsuche.png](../assets/volltextsuche.png)                       | `web-storagesearchresult--default`                                                                 | Datei mit gefundenem Textausschnitt.                                 |
| [xrag.png](../assets/xrag.png)                                         | `web-settings-settings-xrag-xragupload--default`                                                   | Uploadbereich für ein XRAG-Paket.                                    |
| [xrag-datenbank-ersetzen.png](../assets/xrag-datenbank-ersetzen.png)   | `web-main-app-xrag-xragtransfer--database-replacement`                                             | Bestätigung vor dem Ersetzen einer Datenbank.                        |
| [modelle-lokal.png](../assets/modelle-lokal.png)                       | `web-settings-models-modelsoverview--cards`                                                        | Modellübersicht als Karten.                                          |
| [modelle-extern.png](../assets/modelle-extern.png)                     | `web-settings-models-modelsoverview--grouped-by-origin`                                            | Tabelle nach Herkunft gruppiert.                                     |
| [cluster.png](../assets/cluster.png)                                   | `web-settings-cluster-clusteroverview--default`                                                    | Übersicht mit drei Verwaltungszielen.                                |
| [service.png](../assets/service.png)                                   | `web-settings-service-servicedashboard--default`                                                   | Maschinen und zugehörige Dienste.                                    |
| [artefakte.png](../assets/artefakte.png)                               | `web-settings-artifacts-artifactdashboard--attachments`                                            | Kachelansicht der Artefakte.                                         |
| [asana-lesetest.png](../assets/asana-lesetest.png)                     | `web-main-agent-agentid-activityid-chatmessage--asana-read`                                        | Geöffnete Schritte und Beispielantwort.                              |
| [asana-mcp.png](../assets/asana-mcp.png)                               | `web-main-agent-agenteditorrole--asana-mcp`                                                        | Anbindung mit der OAuth-App „Asana Demo“.                            |

## Externe Abbildungen

Die beiden folgenden Bilder im [Asana-Tutorial](../agent/edit/asana.md) zeigen die englische Asana-Oberfläche vom 11. Dezember 2026. Client-ID, Client Secret, Kontodaten und Inhalte aus Projekten sind ausgespart.

| Abbildung                                          | Gezeigter Schritt                                         |
| -------------------------------------------------- | --------------------------------------------------------- |
| [asana-app-typ.png](../assets/asana-app-typ.png)   | Registrierung mit dem App-Typ Asana MCP                   |
| [asana-freigabe.png](../assets/asana-freigabe.png) | Angeforderte Berechtigungen prüfen und Zugriff bestätigen |

## Bilder aktualisieren

Speichere Aufnahmen in `docs/de/assets/`. Sie werden beim Veröffentlichen mitkopiert. Die Linux-CI-Referenzbilder unter `tests/visual/__screenshots__/linux/` werden separat mit `npm run storybook:visual` geprüft und nur bei bestätigten UI-Änderungen aktualisiert.

Prüfe zuerst den zugehörigen Ablauf im aktuellen Code beziehungsweise in der laufenden Oberfläche. Übernimm danach eine geeignete visuelle Referenz oder erstelle eine neue Aufnahme mit unkritischen Beispieldaten. Wähle den Bildausschnitt direkt bei der Aufnahme so, dass er die relevante Komponente vollständig mit einem kleinen Rand zeigt. Vermeide leere Vollseitenflächen und angeschnittene Bedienelemente. Kontrolliere Bildinhalt, Sprache, sichtbare Fehlermeldungen, Alternativtext und die Darstellung in einer gerenderten Anleitung. Passe dieses Verzeichnis sowie die betroffene Anleitung an.
