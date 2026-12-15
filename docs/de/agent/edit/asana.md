---
title: "Asana über MCP mit einem bestehenden Agenten verbinden"
description: "Die Asana-OAuth-App in schorn.ai hinterlegen, sie einer bestehenden Agentenrolle zuordnen und das eigene Asana-Konto im Chat verbinden."
lang: de
meta:
  app_urls:
    - "/settings/connections"
    - "/settings/connections/new/oauth"
    - "/agent/[agentId]/edit?view=roles"
    - "/agent/[agentId]/[activityId]"
    - "/me/connections"
  required_role: "Globale Administration für die OAuth-App, Arbeitsplatzadministration für die Anbindung in der Rolle und Zugriff auf den Agenten für die persönliche Anmeldung."
  role_scope: "Instanz, gewählter Arbeitsplatz und eigenes Asana-Konto"
  prerequisites: "Bestehender schorn.ai-Agent mit Werkzeugunterstützung, Zugriff auf den gewünschten Asana-Arbeitsbereich und Netzwerkzugriff auf Asana. Für die Registrierung der OAuth-App ist Zugriff auf die Asana-Entwicklerkonsole erforderlich."
  status: "verfügbar"
  last_verified: "2026-12-11"
  source_files:
    - "apps/web/app/(settings)/settings/connections/_components/ConnectionForm.tsx"
    - "packages/database/src/connections/connectionInputSchema.ts"
    - "apps/web/app/(main)/agent/[agentId]/edit/page.tsx"
    - "apps/web/app/(main)/agent/_actions/updateAgent.ts"
    - "apps/web/app/(main)/agent/_components/AgentEditorRoleTools.tsx"
    - "apps/web/app/(main)/agent/_components/AgentEditorRoleMCPs.tsx"
    - "apps/web/app/(main)/agent/_components/AgentConnectionSelect.tsx"
    - "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMCPAuthorization.tsx"
    - "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatToolApproval.tsx"
    - "apps/web/app/(main)/agent/[agentId]/[activityId]/_components/ChatMessagePartToolMCP.tsx"
    - "apps/web/app/api/mcp/oauth/route.ts"
    - "apps/web/app/api/mcp/oauth/callback/route.ts"
    - "packages/realtime/src/mcp/MCPOAuthProvider.ts"
    - "apps/realtime/src/chat/MCPToolSession.ts"
    - "apps/web/app/(settings)/me/connections/page.tsx"
---

# Asana über MCP mit einem bestehenden Agenten verbinden

OAuth-App schon in schorn.ai gespeichert? [Weiter zur Agentenrolle](#2-asana-im-agenten-anbinden). Asana dort schon aktiv? [Direkt zum Lesetest](#3-verbindung-im-chat-testen).

## 1. OAuth-App einmalig einrichten

1. **schorn.ai** · Öffne als globale:r Administrator:in **Einstellungen → Verbindungen → Neue Verbindung → OAuth-App** (bei vorhandenen Verbindungen über **Optionen**). Gib als Namen `Asana Demo` und als **OAuth-Aussteller (Issuer)** `https://app.asana.com` ein. Kopiere die **Callback-URL beim Anbieter**. Lass das Formular offen.
2. **Asana** · Wähle in der [Entwicklerkonsole](https://app.asana.com/0/my-apps) **New app**, gib einen Namen ein und wähle **Asana MCP**. Bestätige die [API Terms](https://asana.com/terms#api-terms) und klicke auf **Create**.
3. **Asana** · Füge unter **OAuth → Redirect URLs → Add redirect URL** die kopierte Callback-URL ein. Bestätige mit **Add → Save changes**. Gib unter **Manage distribution → Specific workspaces → Add workspace** deinen Arbeitsbereich frei und speichere.
4. **schorn.ai** · Übertrage **Client ID** und **Client secret** aus **Asana → OAuth → App credentials** in das offene Formular und klicke auf **Speichern**.

![In Asana ist beim Erstellen der App der Typ „Asana MCP“ ausgewählt.](../../assets/asana-app-typ.png)

## 2. Asana im Agenten anbinden

Öffne als Arbeitsplatzadministrator:in deinen Agenten über **Bearbeiten → Rollen**. Wähle in der gewünschten Rolle **Werkzeuge → Externes Werkzeug (MCP) anbinden**. Über **OAuth-App** blendest du das Auswahlfeld ein.

| Feld      | Wert                           |
| --------- | ------------------------------ |
| Name      | `Asana`                        |
| URL       | `https://mcp.asana.com/v2/mcp` |
| OAuth-App | `Asana Demo (OAuth)`           |

Lass die HTTP-Header leer und klicke auf **Speichern**.

![Im Reiter Externe Werkzeuge (MCP) ist für Asana die OAuth-App „Asana Demo“ ausgewählt.](../../assets/asana-mcp.png)

## 3. Verbindung im Chat testen

Teste die Verbindung in einem **neuen Chat** mit dieser Frage.

> Wie viele Asana-Arbeitsbereiche sehe ich? Prüfe das mit `get_user` über Asana MCP.

Beim ersten Abruf wählst du **Mein Konto verbinden**. Prüfe die Rechte in Asana und bestätige mit **Allow**. Die Freigabe umfasst auch Schreibrechte.

![Asana zeigt die Schreibrechte für Aufgaben, Projekte und Kommentare und die Schaltfläche „Allow“ zur Freigabe für schorn.ai Demo.](../../assets/asana-freigabe.png)

Öffne im Chat **Schritte → MCP-Werkzeug: get_user**. Steht dort **Abgeschlossen** und erscheint dein Arbeitsbereich im Ergebnis unter `workspaces`, funktioniert die Verbindung.

![Der Chat zeigt die beiden Asana-Aufrufe „Verfügbare Werkzeuge laden“ und „get_user“. Darunter steht die Antwort 1.](../../assets/asana-lesetest.png)

[Persönliche Verbindung verwalten](../../me/connections.md)

<details>
<summary>Zugehörige schorn.ai-MCP-Werkzeuge</summary>

- `platform_connections_list` und `platform_connection_save` verwalten die OAuth-App mit der Stufe und Berechtigung **Globale:r Administrator:in**.
- `platform_agent_update` speichert die Anbindung ab Stufe **Arbeitsplatzadministrator:in** mit Verwaltungsrechten im Arbeitsplatz des Agenten.
- `platform_personal_mcp_connections` und `platform_personal_mcp_disconnect` zeigen und trennen eigene Verbindungen ab Stufe **Benutzer:in**. Die Asana-Registrierung und die persönliche Zustimmung erfolgen im Browser.

</details>
