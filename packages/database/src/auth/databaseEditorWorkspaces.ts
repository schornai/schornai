import type { UserClaims } from "./_types.ts";

/** A user-level delegation can never discard a source editor's read rule.
 * Carry the restriction through queued jobs as well as the immediate JWT. */
export function databaseEditorWorkspaces(
  claims: UserClaims,
  current: UserClaims = [],
  inherited: string[] = [],
) {
  if (claims === "admin") return [];
  const editors = new Set(inherited);
  if (current !== "admin")
    for (const { role, organization_id } of current)
      if (role === "editor") editors.add(organization_id);
  if (!editors.size) return [];
  return claims.flatMap(({ organization_id, role }) =>
    role === "user" && editors.has(organization_id) ? [organization_id] : [],
  );
}
