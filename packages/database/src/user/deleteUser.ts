import type { SupabaseClient } from "../_shared/_types.ts";

/** Server only. The caller must verify the live global administrator and pass
 * their authenticated ID. Auth deletes the account, sessions and related
 * application data in one transaction, including the cleanup jobs. */
export async function deleteUser(
  userId: string,
  {
    actorId,
    supabaseServiceRole,
  }: { actorId: string; supabaseServiceRole: SupabaseClient },
) {
  if (userId.toLowerCase() === actorId.toLowerCase())
    throw new Error("CANNOT_DELETE_SELF");
  const { error } = await supabaseServiceRole.auth.admin.deleteUser(userId);
  if (error) throw new Error("USER_DELETE_FAILED");
}
