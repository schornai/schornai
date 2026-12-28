import type { SupabaseClient } from "../_shared/_types.ts";
import { getAgentWorkspaceId } from "../agent/getAgentWorkspaceId.ts";
import { setSystemConfigs } from "./setSystemConfigs.ts";
import type { SystemStartPage } from "./startPage.ts";

/** Server only. Authorize a global administrator before supplying the service-role client. */
export async function saveSystemStartPage(
  input: SystemStartPage,
  { supabase }: { supabase: SupabaseClient },
) {
  if (
    input.agentId &&
    !(await getAgentWorkspaceId(input.agentId, { supabase }))
  )
    throw new Error("AGENT_UNAVAILABLE");
  await setSystemConfigs({ startPage: JSON.stringify(input) }, { supabase });
}
