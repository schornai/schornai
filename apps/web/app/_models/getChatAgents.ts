import "server-only";
import { getChatAgentStyles } from "@schornio/aibox-package-database/agent/getChatAgentStyles";
import type { Agent } from "@schornio/aibox-package-database/agent/_types";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import type { ChatAgents } from "../(main)/agent/[agentId]/[activityId]/_components/chatAgents";
import { getCurrentUserConfigFavorites } from "./currentUserConfigFavorites";

export async function getChatAgents(
  main: Agent,
): Promise<ChatAgents | undefined> {
  const scopes = main.roles.flatMap(({ toolDelegation }) =>
    toolDelegation?.active ? [toolDelegation.scope] : [],
  );
  if (!scopes.length) return undefined;
  const supabase = await createSupabaseServerClient();
  const [agents, { favorites, showInSidebar, version }] = await Promise.all([
    getChatAgentStyles({
      supabase,
      workspaceId: scopes.includes("user") ? undefined : main.workspaceId,
    }),
    getCurrentUserConfigFavorites(),
  ]);
  return {
    favorites: { favorites, showInSidebar, version },
    byId: new Map(agents.map(({ id, color, icon }) => [id, { color, icon }])),
  };
}
