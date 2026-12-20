import type { Agent } from "./_types.ts";
import type { SupabaseClient } from "../_shared/_types.ts";
import { getAgentDatabases } from "./getAgentDatabases.ts";

/** Validate references as the person configuring the agent. Each chat still
 * uses the invoking person's database permissions, including for writes. */
export async function requireDatabaseMounts(
  agent: Agent,
  { supabase }: { supabase: SupabaseClient },
) {
  const mounts = agent.roles.flatMap((role) => role.databaseMounts ?? []);
  if (!mounts.length) return;
  const catalog = await getAgentDatabases(agent, { supabase });
  for (const { databaseId, tableId } of mounts) {
    const database = catalog.find((item) => item.id === databaseId);
    if (
      !database ||
      (tableId && !database.tables.some((table) => table.id === tableId))
    )
      throw new Error("DATABASE_UNAVAILABLE");
  }
}
