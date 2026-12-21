import type { DatabaseTable } from "./_types.ts";
import type { UserClaims } from "../auth/_types.ts";

/** Describe the actor's current workspace permissions. Entry points still
 * enforce their tool level or manifest mode for each operation. */
export function getDatabaseRowAccess(
  workspaceId: string,
  claims: UserClaims,
  table: Pick<DatabaseTable, "ownRowsOnly" | "editorsReadOnly"> = {},
) {
  const workspaceAdmin =
    claims === "admin" ||
    claims.some(
      (claim) =>
        claim.organization_id === workspaceId &&
        claim.role === "workspace-admin",
    );
  const canEdit =
    workspaceAdmin ||
    (!table.editorsReadOnly &&
      claims.some(
        (claim) =>
          claim.organization_id === workspaceId && claim.role === "editor",
      ));
  return {
    canEdit,
    canViewAll: !table.ownRowsOnly || workspaceAdmin,
    workspaceAdmin,
  };
}
