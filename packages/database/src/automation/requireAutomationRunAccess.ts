import type { SupabaseClient } from "../_shared/_types.ts";

/** Recheck the event with the automation owner's current, limited claims.
 * The scheduler's service client sees runs that the owner can no longer read.
 * The event policy covers deleted rows as well as live ones. */
export async function requireAutomationRunAccess(
  id: string,
  { supabase }: { supabase: SupabaseClient },
) {
  const { data, error } = await supabase
    .from("automation_runs")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) throw new Error("NOT_AUTHORIZED");
}
