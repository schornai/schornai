import type { SupabaseClient } from "../_shared/_types.ts";

/** Session expiry can precede JWT expiry. Use the subscriber's own client. */
export async function getDatabaseSessionDeadline({
  supabase,
}: {
  supabase: SupabaseClient;
}) {
  const { data, error } = await supabase.rpc("database_session_deadline");
  if (error) throw new Error("NOT_AUTHORIZED");
  return data ?? Infinity;
}
