---
title: "Modelle verwalten"
description: "Lokale Modelle ansehen und externe Modelle für Chat, Dokumentensuche und Transkription verbinden."
lang: de
meta:
  app_urls:
    ["/models", "/models/[modelId]", "/models/new", "/models/new/[provider]"]
  required_role: "Arbeitsplatzadministrator:in für Modellinformationen und den Export veröffentlichter Modelle. Globale Administrator:in für Änderungen und den Export automatisch erkannter Ollama-Modelle."
  role_scope: "Gesamte Instanz"
  prerequisites: "Eine aktive lokale Modelllaufzeit oder Zugangsdaten für einen unterstützten externen Anbieter."
  status: "verfügbar"
  last_verified: "2026-12-26"
  source_files:
    - "apps/web/app/(settings)/_components/Sidebar.tsx"
    - "apps/web/app/_components/SidebarFooter.tsx"
    - "apps/web/app/(settings)/models/page.tsx"
    - "apps/web/app/(settings)/models/[modelId]/page.tsx"
    - "apps/web/app/_models/getModelCatalog.ts"
    - "apps/web/app/(settings)/models/_components/ModelsOverview.tsx"
    - "apps/web/app/(settings)/models/_components/ModelDetails.tsx"
    - "apps/web/app/_components/xrag/XRAGObjectActions.tsx"
    - "packages/realtime/src/platform/xragTools.ts"
    - "apps/web/app/(settings)/models/_components/ModelCard.tsx"
    - "apps/web/app/(settings)/models/_components/ModelEditor.tsx"
    - "apps/web/app/(settings)/models/_components/AddExternalModel.tsx"
    - "apps/web/app/(settings)/models/_actions/addExternalModel.ts"
    - "apps/web/app/(settings)/models/_actions/discoverModels.ts"
    - "packages/realtime/src/models/listExternalModels.ts"
    - "packages/realtime/src/platform/settingsTools.ts"
    - "apps/web/app/(settings)/models/new/page.tsx"
    - "apps/web/app/(settings)/models/new/[provider]/page.tsx"
    - "apps/web/app/(settings)/models/_components/ExternalModelForm.tsx"
    - "apps/web/app/(settings)/models/_components/ProviderSelection.tsx"
    - "apps/web/app/(settings)/models/_components/ModelMetadataForm.tsx"
    - "apps/web/app/(settings)/models/_actions/updateModelMetadata.ts"
    - "apps/web/app/(settings)/models/_actions/deleteModel.ts"
    - "apps/web/app/(settings)/models/_actions/refreshOllamaModels.ts"
    - "apps/web/app/(settings)/models/_actions/deleteOllamaModel.ts"
    - "apps/web/app/(settings)/models/_components/ModelRemove.tsx"
    - "packages/database/src/aiModel/getModelUsage.ts"
    - "packages/realtime/src/localModels/inventory.ts"
    - "packages/realtime/src/localModels/ollama.ts"
    - "packages/realtime/src/platform/adminTools.ts"
    - "packages/database/src/aiModel/updateAIModelMetadata.ts"
    - "packages/database/src/aiModel/deleteAIModel.ts"
    - "apps/web/app/_components/InfoModel.tsx"
    - "packages/realtime/src/models/externalMediaModel.ts"
    - "packages/realtime/src/models/getChatModel.ts"
    - "packages/realtime/src/models/withContextCompression.ts"
    - "apps/web/app/_components/ModelContextSize.tsx"
    - "packages/database/src/aiModel/createExternalAIModel.ts"
    - "packages/database/src/aiModel/updateExternalAIModel.ts"
    - "packages/database/src/aiModel/getExternalAIModelConnection.ts"
    - "supabase/migrations/20261018103000_atomic_external_model_credentials.sql"
    - "supabase/migrations/20261112132204_context_compression.sql"
---

# Modelle verwalten

Öffne **Modelle** in der Seitenleiste der Einstellungen oder im Kontomenü links unten. Als Arbeitsplatzadministrator:in siehst du dort die registrierten lokalen und externen Modelle mit ihren öffentlichen Eigenschaften. Veröffentlichte lokale Modelle kannst du als XRAG exportieren. Bei automatisch erkannten Ollama-Modellen ist dafür die globale Administration erforderlich. Verbindungseinstellungen, Anlegen, Bearbeiten und Löschen sind der globalen Administration vorbehalten.

## Gemeinsame Übersicht

![Gemeinsame Modellübersicht als Karten](../assets/modelle-lokal.png)

Unter **Optionen** wechselst du zwischen Karten- und Tabellenansicht, sortierst nach Name und gruppierst nach Modelltyp, Herkunft, Anbieter oder Anfangsbuchstabe. Ohne Gruppierung erscheinen alle für dich sichtbaren Modelle in einer Liste. Mit der Suche findest du Modelle anhand von Name, Beschreibung, Anbieter oder Kennung. Eine angepasste Ansicht lässt sich über **Ansicht speichern** als persönliche Voreinstellung sichern. Ein Klick auf die Modellkarte öffnet eine eigene Modellseite mit Kennung und den hinterlegten Eigenschaften, beispielsweise Kontextgröße, Werkzeugunterstützung oder Vektordimensionen.

## Ollama-Modelle aktualisieren

Die Plattform funktioniert auch allein mit externen Modellen. Bei [aktiviertem Ollama](../box-admin/index.md#ollama-auf-dem-mac) liest sie die installierten Modelle beim Start, nach der Installation eines [XRAG-Modells](xrag.md) und nach dem Löschen über die Plattform ein.

Hast du zum Beispiel auf dem Mac `ollama pull qwen3:8b` oder `ollama rm qwen3:8b` ausgeführt, wähle als globale Administrator:in **Ollama-Modelle aktualisieren**. Die Liste und die Worker übernehmen den neuen Stand. Das Öffnen der Seite löst keinen Abgleich aus. Zwischen diesen Aktionen findet keine regelmäßige Abfrage statt.

Neue Modelle erscheinen mit ihrem Ollama-Namen einschließlich Tag. Ein eigener Anzeigename und die Dokumentation bleiben beim Aktualisieren erhalten. Der Kurzname eines Modells und sein Tag `:latest` bezeichnen denselben Eintrag. Bestehende Namen wie `local_registry.schorn.ai/library/…` bleiben gültig.

Hast du früher nur den Eintrag in der Plattform gelöscht, erscheint das Modell beim nächsten Abgleich wieder, sofern Ollama es weiterhin anbietet. Es erhält eine neue Modell-ID. Den früheren Anzeigenamen und die Beschreibung kann die Plattform aus dem gelöschten Eintrag nicht wiederherstellen.

- **Offline** bedeutet, dass Ollama beim letzten Abgleich nicht erreichbar war. Starte die Instanz und aktualisiere die Liste erneut. Andere Anbieter bleiben nutzbar.
- **Nicht unterstützt** bedeutet, dass der Einsatzzweck oder die Eigenschaften nicht ausreichend bestimmt werden konnten oder die Plattform sie nicht unterstützt. Für die semantische Suche sind 384, 768, 1024 oder 1536 Dimensionen möglich. Cloud-Verweise in Ollama werden nicht als lokale Modelle angeboten.
- Bei einer älteren oder unbekannten externen Ollama-Version sehen globale Administrator:innen einen Hinweis. Du kannst die Instanz weiterverwenden.

Bei Sprachmodellen zeigen Karten, Tabelle und Detailseite die Kontextgröße in Tokens.
Bei **Keine Kontextgröße** erklärt der Tooltip, dass die automatische
Kontextkomprimierung deaktiviert ist. Dasselbe gilt für die aufgeklappte Modellinformation
am Agenten, auch für abweichende Rollenmodelle.

## Externe Modelle

Bei einem Speicherfehler bleiben die bisherige Verbindung und ihr Schlüssel erhalten. Korrigiere die gemeldeten Eingaben und speichere erneut; nach einem fehlgeschlagenen Anlegen musst du keinen unvollständigen Modelleintrag löschen.

![Tabellenansicht nach intern und extern gruppiert](../assets/modelle-extern.png)

In einem verwalteten Cloud-Pod richtet die Cloud die für den Pod freigegebenen Modelle und den Instanzschlüssel automatisch ein. Ist **BGE M3** freigegeben, kannst du es als Embedding-Modell für eine Dokumentenablage auswählen. Es verwendet 1.024 Dimensionen. Die Buchung und das Modellguthaben verwaltest du in der Cloud-Konsole.

Darunter sowie im **Optionen**-Menü öffnet **Externes Modell hinzufügen** die Anbieterauswahl. Verfügbar sind Mistral, Hugging Face, OpenAI, Azure OpenAI, Anthropic, Anthropic über Amazon Bedrock, Google und OpenAI-kompatible Endpunkte. Jeder Anbieter hat eine eigene Einrichtungsseite.

Für OpenAI, Azure OpenAI, Mistral, Google und OpenAI-kompatible Endpunkte wählst du beim Anlegen den **Modelltyp**. Verwende eine Modellkennung oder Bereitstellung, die den gewählten Aufruf unterstützt. Bei Google benötigt die Transkription ein Modell für Datei-Transkription.

- **Externes Embedding-Modell**. Wähle die vom Modell unterstützte Vektordimension (384, 768, 1024 oder 1536). Diese Größe gilt für Indexierung und Suche und wird beim Anlegen festgelegt. In der [Dokumentenablage](../app/documents/edit.md) kannst du das Modell für die semantische Suche auswählen. Der Anbieter erhält beim Indexieren Textabschnitte und bei einer semantischen Suche den Suchtext.
- **Externes Transkriptionsmodell**. Wähle es in den [Transkriptor-Einstellungen](../app/transcribe/edit.md). Der Realtime-Server extrahiert die Tonspur und sendet sie mit den konfigurierten Erkennungshinweisen an den Anbieter. Dies funktioniert auch für Sprachnachrichten und ohne lokalen Whisper-Worker. Es gelten die Datei- und Laufzeitgrenzen des Anbieters.

Gib auf der Einrichtungsseite einen Anzeigenamen und die Zugangsdaten ein. Unter dem API-Schlüssel steht die Modellkennung. Nach Eingabe des Schlüssels lädt die App die Modellliste automatisch. **Modelle laden** startet einen erneuten Abruf. Im Suchfeld kannst du die geladenen Modelle filtern und auswählen.

Fehlt ein Modell in der Liste oder schlägt der Abruf fehl, gib die Modellkennung manuell ein und wähle **„… verwenden“**. Die Liste enthält nur Modelle mit gültiger Kennung. Fehlt der Anzeigename, steht dort die Kennung.

- **OpenAI-kompatibel:** HTTPS-Basis-URL inklusive Versionspfad, zum Beispiel `https://api.example.com/v1`. Ein API-Schlüssel ist optional, wenn der Endpunkt keine Authentifizierung verlangt.
- **Azure OpenAI:** Basis-URL `https://RESOURCE.openai.azure.com/openai/v1`, API-Schlüssel und der Name deiner Bereitstellung. Der allgemeine Modellkatalog liefert keine Liste der eigenen Bereitstellungen; deshalb wird der Name manuell eingegeben.
- **Anthropic über Amazon Bedrock:** AWS-Region und Bedrock-API-Schlüssel. Für den Katalogabruf benötigt der Schlüssel Berechtigungen für `ListFoundationModels` und `ListInferenceProfiles`. Alternativ gibst du die Modellkennung oder Inference-Profile-ID manuell ein. IAM-Zugangsdaten werden in dieser Oberfläche nicht verwendet.
- **Andere native Anbieter:** API-Schlüssel beziehungsweise Hugging-Face-Token und Modellkennung; die API-Adresse ist bereits hinterlegt.

**Kontextgröße (Tokens)** ist optional. Bei der Auswahl eines neuen Modells übernimmt
schorn.ai eine verfügbare Grenze aus dem Anbieter-Katalog (Google, Anthropic, Mistral).
Andere Kataloge liefern derzeit keine von schorn.ai ausgewertete Grenze. Eigene Eingaben
und gespeicherte Einstellungen werden nicht automatisch überschrieben. Trage die tatsächlich
nutzbare Grenze deiner Bereitstellung ein; ein zu hoher Wert kann weiterhin Anbieterfehler
verursachen. Leer lassen oder den Wert entfernen deaktiviert die automatische Komprimierung.
Bestehende Modelle ohne Grenze bleiben unverändert deaktiviert.

Zugangsdaten in URLs, Query-Parameter und Fragmente sind nicht erlaubt. Schlüssel werden ausschließlich serverseitig gespeichert und nie erneut angezeigt. Auf der Detailseite eines gespeicherten externen Modells kannst du Anzeigename, Modellkennung, Verbindungseinstellungen und Schlüssel ändern. Ein leeres Schlüsselfeld behält den bisherigen Schlüssel. Die Modellliste verwendet die gespeicherten Zugangsdaten serverseitig; du musst den Schlüssel nicht erneut eingeben. Bei einer noch nicht gespeicherten Änderung der Adresse oder Region speicherst du zuerst oder gibst einen neuen Schlüssel ein.

Nach dem Speichern erscheint das Modell in der gemeinsamen Übersicht. Ein Sprachmodell kann als [Agentenmodell](../agent/edit/einstellungen.md) oder als Modell einer Rolle ausgewählt werden. Bei Verwendung werden Gesprächsinhalte und gegebenenfalls Anhänge an den konfigurierten Anbieter übertragen. Dessen Unterstützung für Bilder, Werkzeuge und andere Funktionen ist Voraussetzung für den jeweiligen Einsatz.

Teste das gespeicherte Modell in einem neuen Chat. Wird der Aufruf abgelehnt, prüfe beim Anbieter, ob der Schlüssel für die gewählte Modellkennung freigeschaltet ist. Trage bei einer Weiterleitungsantwort die endgültige HTTPS-API-Adresse ein; die App folgt keinen HTTP-Weiterleitungen.

## Modelldetails

Unter der Modellkarte findest du die für das Modell verfügbaren Aktionen. Bei exportierbaren lokalen Modellen kannst du den XRAG-Export und die Paketauswahl öffnen. Mit globalen Administratorrechten kannst du hier auch die Metadaten bearbeiten oder das Modell nach Bestätigung löschen.

Die Übersicht zeigt links die Modellkarte und rechts aufklappbare Infobereiche für Eigenschaften und Dokumentation. Bei einem lokalen Modell erstellt **XRAG exportieren** den Download aus den installierten Modelldateien auf dem Core-Host. Sind die Dateien dort nicht lesbar, kann die Instanz ein veröffentlichtes Modellarchiv aus dem Dateikatalog verwenden. Mit **Zu XRAG-Paket hinzufügen** nimmst du das Modell in eine persönliche Auswahl auf. Unter **Apps → XRAG Import und Export → Export** kannst du diese Modelle und weitere Ressourcen gemeinsam als eine Datei herunterladen. [Anleitung zum Paketdownload](xrag.md#mehrere-objekte-als-ein-paket-herunterladen).

Als globale Administrator:in siehst du zusätzlich die Bearbeitungsreiter **Verbindung** (bei externen Modellen) und **Name und Dokumentation**. Die Stift-Schaltflächen öffnen den passenden Reiter. Unter **Verbindung** aktualisierst du den Modellkatalog und bearbeitest die Anbindung. **Name und Dokumentation** enthält den Editor und die Löschfunktion. Die Markdown-Vorschau lässt sich neben dem Eingabefeld aufklappen. Auf kleinen Bildschirmen erscheint sie darunter.

## Namen und Dokumentation bearbeiten

Als globale Administrator:in kannst du auf der Detailseite jedes Modells den **Anzeigenamen** und die **Dokumentation** bearbeiten. Die Dokumentation unterstützt Markdown; **Markdown-Vorschau** zeigt die formatierte Fassung. **Speichern** übernimmt beide Felder. Die Dokumentation verwendet das vorhandene Beschreibungsfeld des Modells und erscheint im aufgeklappten Modell-Infobereich, zum Beispiel beim Agenten. Die technische Modellkennung bleibt durch eine Namensänderung unverändert.

## Modelle löschen

Mit globalen Administratorrechten öffnest du über **Modell löschen** die Bestätigung. Sie zeigt für Ollama die betroffenen Agenten einschließlich Rollen und die Dokumentindizes an. Prüfe die Modellkennung vor dem Bestätigen.

**Bei Ollama entfernst du den Tag direkt aus der verbundenen Instanz.** Das betrifft auch andere Apps, die diese Instanz verwenden. Wurde der Tag inzwischen aktualisiert, aktualisiere die Liste und prüfe das Modell erneut. Nach dem Entfernen verschwindet es aus der Auswahl. Agenten und Indizes behalten ihre Referenzen. Weise ihnen ein verfügbares Modell zu oder installiere dasselbe Modell erneut und aktualisiere die Liste. Nach einem Wechsel des Embedding-Modells musst du [neu indexieren](../app/documents/edit.md).

Bei externen Modellen werden der Eintrag und der gespeicherte API-Schlüssel entfernt. Bei MLX bleibt die lokale Installation erhalten. Das Löschen eines Modells zieht bereits veröffentlichte XRAG-Archive nicht zurück.

## Zugehörige MCP-Werkzeuge

- `platform_models_list` liefert ab Stufe **Benutzer:in** die lesbaren Modellmetadaten einschließlich der Modell-ID. Entfernte Modelle fehlen in der Liste. Nur mit globalen Administratorrechten und der Stufe **Globale:r Administrator:in** siehst du auch Modelle mit dem Status **Offline** oder **Nicht unterstützt** und kannst mit `includeConnectionDetails: true` die Verbindungseinstellungen externer Modelle abrufen. Direkte MCP-Clients mit dieser Freigabe erhalten die Verbindungsdetails standardmäßig. API-Schlüssel und HTTP-Header bleiben privat.
- `platform_xrag_export` liefert für `kind: "model"` und die Modell-ID einen zehn Minuten gültigen Downloadlink. `platform_xrag_saved_package_add` nimmt dieselbe Auswahl in ein eigenes Paket auf. Beide Werkzeuge erfordern mindestens **Arbeitsplatzadministrator:in** und Zugriff auf das lokale Modell. Der Export nutzt installierte Modelldateien auf dem Core-Host oder ein veröffentlichtes Modellarchiv.
- `platform_xrag_saved_package_export` startet ab Stufe **Arbeitsplatzadministrator:in** einen Hintergrundauftrag für das eigene Paket. Mit `platform_xrag_export_jobs` prüfst du den Fortschritt, mit `platform_xrag_export_download` erhältst du einen Link zum fertigen Gesamtarchiv. Der Download setzt weiterhin Zugriff auf die enthaltenen Ressourcen voraus.
- `platform_models_discover` ermittelt die verfügbaren Modelle eines Anbieters. Wie in der App werden Einträge ohne gültige Kennung übersprungen. Eine fehlerhafte Katalogseite bricht den Abruf ab. Du brauchst die Stufe **Globale:r Administrator:in** und globale Administratorrechte.
- `platform_model_create`: Externes Modell registrieren. Mindeststufe: **Globale:r Administrator:in**.
- `platform_model_connection_update`: Modellverbindung ändern. Mindeststufe: **Globale:r Administrator:in**.
- `platform_model_metadata_update`: Modellname und Beschreibung ändern. Mindeststufe: **Globale:r Administrator:in**.
- `platform_model_delete` entfernt externe oder MLX-Registrierungen. Mindeststufe **Globale:r Administrator:in** mit globalen Administratorrechten.
- `platform_local_models_refresh` gleicht die Modellliste und die Worker mit der verbundenen Instanz ab und liefert den Status. `platform_local_model_usage` zeigt die betroffenen Agenten und Indizes für eine Modell-ID. Beide erfordern die Stufe **Globale:r Administrator:in** und globale Administratorrechte.
- `platform_local_model_delete` entfernt ein Ollama-Modell auch für andere Apps. Erforderlich sind die Stufe **Globale:r Administrator:in**, globale Administratorrechte, eine erreichbare Instanz, `id` und der aktuelle `config.digest` aus `platform_models_list` sowie `confirm: true`. Bei einem Agenten ist eine Freigabe notwendig.
- Für automatisch erkannte Ollama-Modelle benötigen auch XRAG-Exporte und die Aufnahme in Pakete die Stufe **Globale:r Administrator:in** mit globalen Administratorrechten.

Jeder Aufruf prüft zusätzlich die Berechtigung für das eigene Konto bzw. die betroffene Ressource. Die Zugriffsstufe verleiht keine Rechte. Voraussetzungen, besondere Grenzen und der vollständige Werkzeugkatalog stehen unter [Plattformzugriff](../agent/edit/plattformzugriff.md).

Bei `platform_model_create`, `platform_models_discover` und `platform_model_connection_update` wählt `modelType` den Typ (`external_llm_v1` als Standard, `external_embedding_v1` oder `external_transcription_v1`). Beim Anlegen und Bearbeiten eines Embedding-Modells ist `embeddingVectorSize` erforderlich. Bei einer Verbindungsänderung müssen Modelltyp und Vektordimension mit der Registrierung übereinstimmen.

Für Sprachmodelle akzeptieren die Werkzeuge zum Anlegen und Bearbeiten das optionale Feld
`contextSize` (positive ganze Tokenzahl; `null` entfernt die Grenze). Der Mindestzugriff
bleibt **admin** mit globale:r Administrator:inberechtigung. `platform_models_discover`
liefert zusätzlich verfügbare Kontextgrenzen; der Abruf allein ändert kein gespeichertes
Modell. Die automatische Komprimierung benötigt kein eigenes Werkzeug.
