---
title: "Öffentliche REST-API"
description: "Eigene Clients mit OAuth anmelden und alle Plattformfunktionen über versionierte HTTP-Ressourcen verwenden."
lang: de
meta:
  app_urls: []
  required_role: "Benutzer:in bis globale:r Administrator:in, abhängig von der Operation."
  role_scope: "Eigenes Konto, freigegebene Arbeitsplätze und globale Verwaltung"
  prerequisites: "Erreichbare HTTPS-Instanz mit /api/v1 und Plattform-OAuth"
  status: "implementiert"
  last_verified: "2026-12-10"
  source_files:
    - "apps/web/app/api/v1/[...path]/route.ts"
    - "apps/web/lib/rest/routes.ts"
    - "apps/web/public/api/v1/openapi.json"
    - "packages/realtime/src/platform/registry.ts"
    - "apps/web/lib/rest/handleRequest.ts"
    - "apps/web/lib/rest/chatEvents.ts"
    - "apps/web/lib/platformMcp/oauth.ts"
---

# Öffentliche REST-API

Web-, Mobil- und Kommandozeilen-Anwendungen können über HTTPS unter `/api/v1` auf die Daten des angemeldeten Benutzers zugreifen. Alle Pfade in der Tabelle sind relativ zu dieser Basis. Antworten und Anfragetexte haben das Format JSON. Beim Lesen eines Chat-Ereignisstroms erhältst du Server-Sent Events.

## Einstieg mit OpenAPI

Rufe auf deiner Instanz `/api/v1` auf. Die Adresse führt zur maschinenlesbaren Referenz unter `/api/v1/openapi.json`. Sie ist ohne Anmeldung lesbar und lässt sich in HTTP-Clients und SDK-Generatoren importieren. Sie enthält Methoden, Parameter, JSON-Schemas, Antworten, Fehler, das entsprechende MCP-Werkzeug und die Mindeststufe jeder Operation. [OpenAPI-Datei im Repository](../../apps/web/public/api/v1/openapi.json)

| Bereich                      | Beispiele für Ressourcen                                                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Arbeitsplätze und Ressourcen | `/workspaces`, `/agents`, `/repositories`, `/transcribers`, `/models`                                                        |
| Chats und Dateien            | `/activities`, Nachrichten, Stapel, Werkzeugfreigaben, Ablaufzeit, Dateisuche, Upload, Transkriptkorrektur und Fortschritt   |
| Persönliche Einstellungen    | `/me`, `/me/permissions`, `/me/grants`, `/favorites`, `/appearance` und eigene Ansichten                                     |
| Automationen                 | `/automations`, Auslöser, manuelle Ausführung und Ausführungshistorie                                                        |
| XRAG                         | `/xrag/transfers`, Pakete, Vorschau, Import, Konfliktentscheidungen, Exportaufträge und Downloads                            |
| Verwaltung                   | Benutzer, Arbeitsplatzrollen, Verbindungen, SSO, Theme, Modellverbindungen, Dienste, Aufgaben und Artefaktveröffentlichungen |

## Anmeldung

1. Lies `/.well-known/oauth-protected-resource/api/v1` und die Metadaten unter `/.well-known/oauth-authorization-server`. Verwende die dort angegebenen Registrierungs-, Autorisierungs-, Token- und Widerrufsadressen.
2. Registriere deinen öffentlichen Client mit Namen und Rückleitungsadresse. Starte den Authorization Code Flow mit PKCE S256, einem zufälligen `state` und `resource=https://DEINE-INSTANZ/api/v1`. Der Benutzer meldet sich an und wählt die zugelassene Zugriffsstufe.
3. Vergleiche beim Rücksprung Adresse und `state`. Tausche den Code mit `code_verifier`, registrierter `redirect_uri`, `client_id` und derselben `resource` gegen Tokens. Erneuere einen ablaufenden Zugriff mit `grant_type=refresh_token`, `client_id`, `refresh_token` und `resource`. Speichere den neuen Refresh-Token nach erfolgreicher Rotation.
4. Sende den Access-Token im Header `Authorization: Bearer …`. Die Instanz prüft Freigabe und aktuelle Ressourcenrechte bei jedem Zugriff. Für Uploads in Dokumentablagen muss der Benutzer mindestens **Editor** im betreffenden Arbeitsplatz sein und diese Stufe freigeben. Die Stufen bauen aufeinander auf. Bearbeiter:innen können eigene Automationen verwalten. Arbeitsplatzadministrator:innen können Agenten, Ablagen und Transkribierer in ihren administrierten Arbeitsplätzen konfigurieren. Die Benutzer-, Modellverbindungs- und SSO-Verwaltung benötigt globale Administratorrechte. Prüfe für jede Operation `x-minimum-access` und ihre Ressourcenbedingungen im OpenAPI-Dokument.

Für eine lokale Entwicklungsinstanz kannst du zum Beispiel `http://localhost:3003` als Ursprung einsetzen. Verwende die tatsächlich veröffentlichte Adresse einschließlich Port für den gesamten Anmeldevorgang. Nach der Freigabe kannst du die eigenen Berechtigungen und erreichbaren Ressourcen direkt abrufen.

```sh
curl -fsS "$SCHORN_ORIGIN/api/v1/me/permissions" -H "Authorization: Bearer $ACCESS_TOKEN"
curl -fsS "$SCHORN_ORIGIN/api/v1/agents" -H "Authorization: Bearer $ACCESS_TOKEN"
```

## Chats und Dateien

| Methode und Pfad                                                            | Inhalt                                                                                                                                                                                                     |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /workspaces`, `/agents`, `/repositories`, `/transcribers`              | Zugängliche Ressourcen als Arrays. Dokumentablagen enthalten `canUpload` für den aktuellen Zugriff.                                                                                                        |
| `GET /favorites`                                                            | Persönliche Favoriten als geordnete Liste aus `type` und `id` im Feld `favorites`, einschließlich der Einstellung `showInSidebar`.                                                                         |
| `GET /activities`                                                           | Eigener Verlauf mit Aktivitäts-ID und Inhalt. Bei Chats enthält `content.chatbotId` die Agenten-ID.                                                                                                        |
| `POST /activities`                                                          | Lege mit `{"kind":"chat","resourceId":"…","label":"…"}` einen Chat an. Für eine Transkription verwende `kind: "transcription"` und die ID des Transkribierers. Antwort 201 mit `activityId` und `storage`. |
| `GET /agents/{agentId}/chats/{activityId}`                                  | Nachrichten in `messages` und Erzeugungszustand in `state`.                                                                                                                                                |
| `GET …/events`                                                              | Chat live lesen. Jedes Ereignis `chat` enthält den vollständigen aktuellen Stand als JSON. Nach Verbindungsende erneut verbinden.                                                                          |
| `POST …/messages`                                                           | Text als `{"text":"Hallo"}` in den Chat einreihen. Antwort 202.                                                                                                                                            |
| `POST …/voice-messages`                                                     | Hochgeladene Audiodatei im selben Chat transkribieren und als Nachricht senden. Antwort 202.                                                                                                               |
| `POST …/abort`, `POST …/retry`                                              | Laufende oder eingereihte Antwort abbrechen bzw. eine fehlgeschlagene Antwort aus dem vorhandenen Verlauf erneut erzeugen.                                                                                 |
| `POST …/file-selections`, `POST …/drafts`, `PUT …/drafts/{messageId}/files` | Eine Datei mit `storage` und `path` auswählen, einen pausierten Entwurf mit `text` erstellen oder seine Anhänge mit `{"files":[{"storage":…,"path":"…"}]}` setzen.                                         |
| `GET {speicher}/files?path=…`, `GET {speicher}/downloads?path=…`            | Ordnerinhalt lesen oder eine kurzlebige signierte Downloadadresse anfordern. Für die Wurzel kann `path` bei `files` entfallen.                                                                             |
| `POST {speicher}/uploads`, `POST {speicher}/file-processing`                | Mit `{"path":"aufnahme.m4a"}` eine Uploadadresse anfordern oder nach einem Upload die Verarbeitung starten.                                                                                                |

Die Auslassungspunkte beginnen jeweils beim Chat-Pfad. Als Speicherpfad sind `/repositories/{id}`, der Chat-Pfad und `/transcribers/{id}/transcriptions/{activityId}` verfügbar. Lade die Dateibytes per PUT mit passendem Content-Type an die zurückgegebene `url`. Signierte Uploads und Downloads verwenden die Signatur in der URL. Sende hier ausschließlich die Dateianfrage ohne OAuth-Header und Cookies.

Für Sprachnachrichten sendest du nach dem Upload direkt `{"voice":{"path":"aufnahme.m4a","duration":12.5,"peaks":[]}}` an `voice-messages`. Die Dauer ist in Sekunden angegeben und auf 300 begrenzt. Der Agent braucht einen zugänglichen Transkribierer mit Whisper-Modell. Ein erneuter Versuch mit demselben Aufnahmepfad schützt vor doppeltem Senden. Bei fehlender Konfiguration antwortet der Server mit 422. Der Chat-Ereignisstrom zeigt das Transkript und die Antwort.

Ungültige Eingaben ergeben 400, fehlende oder abgelaufene Tokens 401, fehlende Berechtigungen 403 und Zustandskonflikte 409. Im Regelfall beträgt das JSON-Limit 512 KiB. Für Inline-Dateiuploads gelten 2 MiB, für Textdateiänderungen 14 MiB und für Inline-Profilbilder, Logos oder XRAG-Assets 15 MiB pro Anfrage. Die inhaltlichen Grenzen stehen im jeweiligen Schema. Größere Dateien verwenden signierte Uploads. Dateitransfers unter `/storage/v1/object/…` laufen über den schorn.ai-Proxy der Instanz.

## Plattform-MCP und Agentenwerkzeuge

Die entsprechenden Werkzeuge sind ab Benutzer `platform_workspaces_list`, `platform_agents_list`, `platform_repositories_list`, `platform_transcribers_list`, `platform_favorites_get` und `platform_activities_list` für lesbare Ressourcen. `platform_activity_create`, `platform_chat_read`, `platform_chat_send`, `platform_chat_voice_send`, `platform_chat_abort` und `platform_chat_retry` benötigen Zugriff auf den Agenten bzw. Chat. MCP-Clients können den aktuellen Chatstand mit `platform_chat_read` abrufen. Den offenen Ereignisstrom stellt die HTTP-Schnittstelle bereit.

Für Anhänge verwenden `platform_chat_file_select`, `platform_chat_draft_update` und `platform_chat_draft_files` dieselben Chat- und Dateirechte. `platform_files_list` und `platform_file_download` erfordern Leserecht. Signierte Aktivitäts-Uploads und Verarbeitung entsprechen `platform_activity_file_upload_url` und `platform_activity_file_process` ab Benutzer mit Schreibrecht. Für Dokumentablagen gelten `platform_file_upload_url` und `platform_file_process` ab Editor im zugehörigen Arbeitsplatz.

Im vollständigen Werkzeugkatalog findest du für jede weitere Operation die benötigte Stufe und die konkreten Ressourcenrechte. Die Anmeldung beim Identitätsanbieter und die persönliche OAuth-Zustimmung erfordern eine interaktive Sitzung. Lokale Darstellungsoptionen und die Installation von Maschinendiensten gehören zum jeweiligen Client oder Rechner. [Plattformwerkzeuge und Berechtigungen](agent/edit/plattformzugriff.md)
