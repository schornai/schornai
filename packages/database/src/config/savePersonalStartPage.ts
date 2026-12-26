import type { SupabaseClient } from "../_shared/_types.ts";
import { getAgentWorkspaceId } from "../agent/getAgentWorkspaceId.ts";
import { getSystemStartPage } from "./getSystemStartPage.ts";
import { setUserConfig } from "./setUserConfig.ts";
import type { PersonalStartPage } from "./startPage.ts";

/** Supply the authenticated caller's ID and their user-scoped client. */
export async function savePersonalStartPage(
  input: PersonalStartPage,
  { supabase, userId }: { supabase: SupabaseClient; userId: string },
) {
  const system = await getSystemStartPage({ supabase });
  if (!system.allowUserOverride) throw new Error("START_PAGE_LOCKED");
  if (
    input.mode === "agent" &&
    !(await getAgentWorkspaceId(input.agentId, { supabase }))
  )
    throw new Error("AGENT_UNAVAILABLE");
  await setUserConfig(userId, "startPage", input, { supabase, replace: true });
}
