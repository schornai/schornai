import { getAgentById } from "@schornio/aibox-database/agent/getAgentById";
import { requirePlatformAccess } from "@schornio/aibox-database/mcp/platformAccess";
import { getRealtimeDocumentPermission } from "@schornio/aibox-database/realtime/getRealtimeDocumentPermission";
import { getChatDocumentName } from "../documents/chat/_utils.ts";
import type { PlatformContext } from "./registry.ts";

/** Authorize the requested agent and conversation before opening its worker-backed Y.Doc. */
export async function authorizePlatformChat(
  input: { agentId: string; activityId: string },
  {
    supabase,
    claims,
    level,
    userId,
  }: Pick<PlatformContext, "supabase" | "claims" | "level" | "userId">,
) {
  const agent = await getAgentById(input.agentId, { supabase });
  requirePlatformAccess(claims, level, "user", agent.workspaceId);
  const name = getChatDocumentName(input);
  if (
    !(await getRealtimeDocumentPermission(name, {
      supabase,
      userId,
      isAdmin: claims === "admin",
    }))
  )
    throw new Error("NOT_AUTHORIZED");
  return name;
}
