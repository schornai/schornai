import type { SupabaseClient } from "../_shared/_types.ts";
import { getStartPagePreferences } from "./getStartPagePreferences.ts";
import type { StartPageAgent, StartPageSettings } from "./startPage.ts";

async function availableAgents(supabase: SupabaseClient) {
  const agents: StartPageAgent[] = [];
  for (;;) {
    const { data, count } = await supabase
      .from("chatbots")
      .select("id,name,organizations!inner(name)", { count: "exact" })
      .order("name")
      .order("id")
      .range(agents.length, agents.length + 499)
      .throwOnError();
    for (const { id, name, organizations } of data)
      agents.push({ id, name, workspaceName: organizations.name });
    if (!data.length || count === null || agents.length >= count) return agents;
  }
}

/** User-scoped client only. Never expose an inaccessible system agent to the viewer. */
export async function getStartPageSettings({
  supabase,
}: {
  supabase: SupabaseClient;
}): Promise<StartPageSettings> {
  const [{ system, personal }, agents] = await Promise.all([
    getStartPagePreferences({ supabase }),
    availableAgents(supabase),
  ]);
  return {
    agents,
    personal,
    system: agents.some(({ id }) => id === system.agentId)
      ? system
      : { ...system, agentId: null },
  };
}
