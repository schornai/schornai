import {
  type PlatformAccessLevel,
  effectivePlatformLevel,
  limitPlatformClaims,
} from "../mcp/platformAccess.ts";
import type { SupabaseClient } from "../_shared/_types.ts";
import type { UserClaims } from "./_types.ts";
import { buildAccessToken } from "../user/buildAccessToken.ts";
import { createClientWithClaims } from "./createClientWithClaims.ts";
import { databaseEditorWorkspaces } from "./databaseEditorWorkspaces.ts";
import { getWorkspaces } from "../workspace/getWorkspaces.ts";
import { userClaimsSchema } from "./_schemas.ts";

/** Server workers only. The user and permission ceiling must come from an
 * authorized job. Recheck the account and current roles, including SSO, without
 * granting new workspaces or exceeding the original delegation. */
export async function getWorkerAuthorization(
  userId: string,
  savedClaims: unknown,
  {
    supabaseServiceRole,
    ceiling,
    databaseEditorWorkspaces: inherited = [],
  }: {
    supabaseServiceRole: SupabaseClient;
    ceiling?: PlatformAccessLevel;
    databaseEditorWorkspaces?: string[];
  },
) {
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
  const delegated = intersectRoles(current, saved, inherited);
  const level = ceiling ? effectivePlatformLevel(delegated, ceiling) : "admin";
  const ids =
    delegated === "admin" && level !== "admin"
      ? (await getWorkspaces({ supabase: supabaseServiceRole })).map(
          ({ id }) => id,
        )
      : [];
  const claims = limitPlatformClaims(delegated, level, ids);
  const prior = databaseEditorWorkspaces(claims, saved, inherited);
  return {
    claims,
    // A receiving agent applies its own tool policy to the original job's
    // current grants. These already include any OAuth or automation ceiling.
    taskAuthorization: {
      userClaims: delegated,
      databaseEditorWorkspaces: databaseEditorWorkspaces(
        delegated,
        current,
        inherited,
      ),
    },
    createClient: () =>
      createClientWithClaims(userId, claims, {
        currentClaims: current,
        ...(prior.length && { databaseEditorWorkspaces: prior }),
      }),
    databaseEditorWorkspaces: databaseEditorWorkspaces(claims, current, prior),
    level,
  };
}

function intersectRoles(
  current: UserClaims,
  saved: UserClaims,
  inherited: string[],
): UserClaims {
  if (saved === "admin") return current;
  if (current === "admin") return saved;
  const ranks = { editor: 1, user: 0, "workspace-admin": 2 };
  const memberships = new Map(
    current.map((role) => [role.organization_id, role]),
  );
  const restricted = new Set(inherited);
  return saved.flatMap((role) => {
    const now = memberships.get(role.organization_id);
    if (!now) return [];
    // User and editor read rules are independent. After an editor loses
    // that membership, a queued request cannot assume the user's visibility.
    if (
      now.role === "user" &&
      (role.role === "editor" || restricted.has(role.organization_id))
    )
      return [];
    return [ranks[now.role] < ranks[role.role] ? now : role];
  });
}
