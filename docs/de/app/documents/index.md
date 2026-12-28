---
title: "Dokumentenablagen"
description: "Gemeinsame Dateien als Wissensbasis organisieren und durchsuchen."
lang: de
meta:
  app_urls: ["/app/documents", "/app/documents/[documentRepositoryId]"]
  required_role: "Benutzer:in (user) oder höher zum Lesen; Bearbeiter:in (editor) für gemeinsame Dateien; Arbeitsplatzadministrator:in für die Konfiguration."
  role_scope: "Betroffener Arbeitsplatz"
  prerequisites: "Keine."
  status: "verfügbar"
  last_verified: "2026-12-25"
  source_files:
    [
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/DocumentRepositoryInfo.tsx",
      "apps/web/app/(main)/app/documents/page.tsx",
      "apps/web/app/(main)/app/documents/_components/DocumentRepositoryCard.tsx",
      "apps/web/app/(main)/app/documents/_components/DocumentRepositoryIconGroupActions.tsx",
      "apps/web/app/(main)/app/documents/_components/DocumentRepositoryIconGroupActionFavorite.tsx",
      "apps/web/app/(main)/app/documents/_components/DocumentRepositoryListProvider.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/page.tsx",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/_components/TabsDocumentRepository.tsx",
      "apps/web/app/_models/getRepositoryHtmlPreview.ts",
      "apps/web/app/(main)/app/documents/[documentRepositoryId]/files/_components/Folder.tsx",
    ]
---

# Dokumentenablagen

Eine **Dokumentenablage** sammelt Dateien eines Arbeitsplatzes. Sie kann von Menschen durchsucht und als Wissensquelle mit Agenten verbunden werden.

## Ablage finden und öffnen

1. Öffne **Apps → Dokumentenablagen**.
2. Suche nach Name oder Beschreibung.
3. Öffne die gewünschte Ablage. Im Reiter **Dateien** siehst du das Hauptverzeichnis. Falls sich stattdessen eine [HTML-Startdatei](files.md#html-seiten-und-startdateien) öffnet, klicke rechts in der Reiterleiste auf **Hauptverzeichnis** oder das Ordnersymbol.

Über die Aktionen an der Karte erreichst du **Infos**, **Als Favorit** und mit entsprechenden Rechten **Bearbeiten**. Unter **Optionen** kannst du die Liste als Kacheln oder Tabelle darstellen, nach Namen sortieren und beispielsweise nach Arbeitsplatz, Favoriten oder Transkriptor gruppieren.

Du kannst auch [Dateien und Ordner als Favoriten speichern](files.md#dateien-und-ordner-als-favoriten-speichern). Oben rechts unter **Optionen** speicherst du die gerade geöffnete Datei oder den gerade geöffneten Ordner. In der Dateiliste öffnest du das **…**-Menü des gewünschten Eintrags oder klickst mit der rechten Maustaste darauf. In der Ablageübersicht zählt für die Gruppierung nach Favoriten nur der Stern an der Ablage selbst.

## Bereiche einer Ablage

| Bereich                                           | Zweck                                                             |
| ------------------------------------------------- | ----------------------------------------------------------------- |
| [Dateien](files.md)                               | Dateien hochladen, Ordner öffnen und verarbeitete Inhalte ansehen |
| [Volltextsuche](search.md)                        | Bei aktivem Suchindex in der gesamten Ablage suchen               |
| [Info](info.md)                                   | Arbeitsplatz, Suchverfahren und weitere Einstellungen prüfen      |
| [Vorschau](files.md#html-seiten-und-startdateien) | Die Startdatei öffnen, sofern für den Ordner verfügbar            |

## Eine Wissensbasis aufbauen

Arbeitsplatzadministrator:innen legen die [Ablage und Suchfunktionen](new.md) an. Bearbeiter:innen laden geeignete Unterlagen hoch. Nach der Verarbeitung können diese durchsucht werden. Soll ein Agent damit arbeiten, muss die Ablage zusätzlich [in seiner Rolle verbunden](../../agent/edit/dokumentenablagen.md) werden.

Bei fehlenden Ablagen prüfe deine [Berechtigungen](../../me/permissions.md). Bei fehlenden Suchergebnissen prüfe zunächst, ob die Datei bereits lesbaren Inhalt enthält.

## Als XRAG exportieren

Arbeitsplatzadministrator:innen können das Objekt unter **Info → XRAG exportieren** einzeln herunterladen. Für einen gemeinsamen Download mit weiteren Ressourcen wählst du **Zu XRAG-Paket hinzufügen** und bestätigst die gewünschten verbundenen Objekte. Der Export enthält die Konfiguration und alle Dateien der Ablage. Unter **Bearbeiten → Einstellungen** kannst du den lesbaren globalen Identifier ändern. Er wird aus dem Titel in kebab-case erzeugt. Die globale ID bleibt bei Import und erneutem Export erhalten, sodass getrennt übertragene Objekte wieder verbunden werden können.

Unter [XRAG Import und Export](../../settings/xrag.md) findest du die Schritte zum Importieren, zur Bestätigung vorhandener Objekte und zum Erstellen oder Entpacken von Sammelarchiven.

## Zugehörige MCP-Werkzeuge

- Mit der Stufe **Benutzer:in** und Lesezugriff listet `platform_repositories_list` die verfügbaren Ablagen samt Einstellungen auf. `platform_files_list` zeigt den Inhalt eines Ordners. Beide liefern den Link im Feld `appUrl`. Die interaktive [Vorschau](files.md#html-seiten-und-startdateien) benötigt einen Browser.
- Ab **Benutzer:in** liest `platform_favorites_get` die Favoriten deines eigenen Kontos. `platform_favorites_update` ersetzt die gesamte Liste mit allen [Datei- und Ordnerpfaden](files.md#zugehörige-mcp-werkzeuge) sowie die Einstellung für die Seitenleiste. Zum Öffnen brauchst du weiterhin Lesezugriff.
- `platform_xrag_export` exportiert die Ablage mit `kind: "documentRepository"`, auf Wunsch mit Modellarchiven. Der Downloadlink gilt zehn Minuten. Die Modelldateien müssen auf dem Core-Host lesbar sein oder als veröffentlichtes Archiv vorliegen.
- `platform_xrag_related_objects` und `platform_xrag_saved_package_add` ermitteln die verbundenen Ressourcen und übernehmen die gewählte Auswahl in ein eigenes Paket.
- Mit `platform_xrag_identity_get` liest du die globale ID. Mit `platform_xrag_identity_set` legst du sie fest oder änderst sie nach Prüfung der bisherigen ID. Bereits exportierte Archive bleiben unverändert.

Für die XRAG-Werkzeuge brauchst du mindestens die Stufe **Arbeitsplatzadministrator:in** und Administratorrechte im betroffenen Arbeitsplatz. Bei einem Paket brauchst du Exportrechte für jedes ausgewählte Objekt.

Import- und Sammelwerkzeuge sowie ihre Grenzen sind unter [XRAG](../../settings/xrag.md#zugehörige-mcp-werkzeuge) dokumentiert.
