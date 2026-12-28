import type { SupabaseClient } from "../_shared/_types.ts";
import { getAgentWorkspaceId } from "../agent/getAgentWorkspaceId.ts";
import { getStartPagePreferences } from "./getStartPagePreferences.ts";

/** Use the viewer's client so agent RLS is rechecked on every visit to /. */
export async function resolveStartPage({
  supabase,
}: {
  supabase: SupabaseClient;
}) {
  const { system, personal } = await getStartPagePreferences({ supabase });
  const agentId =
    personal.mode === "system" ? system.agentId : personal.agentId;
  return {
    agentId:
      agentId && (await getAgentWorkspaceId(agentId, { supabase }))
        ? agentId
        : null,
    allowUserOverride: system.allowUserOverride,
  };
}
