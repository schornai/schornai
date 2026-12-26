import type { SupabaseClient } from "../_shared/_types.ts";

// Use the caller's client. The directory needs only public metadata,
// never other agents' prompts, connections or role configurations.
export async function getAgentChoices({
  supabase,
  workspaceId,
  page,
  abortSignal,
}: {
  supabase: SupabaseClient;
  workspaceId?: string;
  page: { excludeId: string; query?: string; offset: number; limit: number };
  abortSignal?: AbortSignal;
}) {
  const query = supabase
    .from("chatbots")
    .select("id, name, description, workspaceId:organization_id")
    .order("name");
  if (workspaceId) query.eq("organization_id", workspaceId);
  query
    .neq("id", page.excludeId)
    .order("id")
    .range(page.offset, page.offset + page.limit - 1);
  if (page.query) {
    // PostgreSQL's ***= prefix makes the rest of the pattern literal
    // (even * and %). Quote the value separately for PostgREST's or filter.
    const pattern = JSON.stringify("***=" + page.query);
    query.or(`name.imatch.${pattern},description.imatch.${pattern}`);
  }
  if (abortSignal) query.abortSignal(abortSignal);
  const { data } = await query.throwOnError();
  return data;
}
