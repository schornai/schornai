import type { SupabaseClient } from "../_shared/_types.ts";

/** Server only. Caller must verify current global administrator access.
 * The delete trigger records Storage and activity cleanup before cascading. */
export async function deleteWorkspace(
  workspaceId: string,
  { supabaseServiceRole }: { supabaseServiceRole: SupabaseClient },
) {
  const { data, error } = await supabaseServiceRole
    .from("organizations")
    .delete()
    .eq("id", workspaceId)
    .select("id")
    .single();
  if (error || !data) throw new Error("WORKSPACE_DELETE_FAILED");
}
