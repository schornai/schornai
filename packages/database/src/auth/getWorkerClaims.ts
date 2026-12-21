import type { SupabaseClient } from "../_shared/_types.ts";
import type { UserClaims } from "./_types.ts";
import { buildAccessToken } from "../user/buildAccessToken.ts";
import { userClaimsSchema } from "./_schemas.ts";

/** Server workers only. The user and permission ceiling must come from an
 * authorized job. Recheck the account and current roles, including SSO, without
 * granting new workspaces or exceeding the original delegation. */
export async function getWorkerClaims(
  userId: string,
  savedClaims: unknown,
  { supabaseServiceRole }: { supabaseServiceRole: SupabaseClient },
): Promise<UserClaims> {
  const {
    data: { user },
    error,
  } = await supabaseServiceRole.auth.admin.getUserById(userId);
  if (
    error ||
    !user ||
    user.id !== userId ||
    (user.banned_until && new Date(user.banned_until) > new Date())
  )
    throw new Error("NOT_AUTHORIZED");
  const current = await buildAccessToken(
    { claims: { app_metadata: user.app_metadata }, user_id: userId },
    { supabaseServiceRole },
  );
  const saved = userClaimsSchema.parse(savedClaims);
  if (saved === "admin") return current;
  if (current === "admin") return saved;
  const ranks = { editor: 1, user: 0, "workspace-admin": 2 };
  const memberships = new Map(
    current.map((role) => [role.organization_id, role]),
  );
  return saved.flatMap((role) => {
    const now = memberships.get(role.organization_id);
    return now ? [ranks[now.role] < ranks[role.role] ? now : role] : [];
  });
}
