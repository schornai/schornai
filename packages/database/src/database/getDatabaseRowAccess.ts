import { type RowAccessRule, accessModesForTable } from "./rowAccess.ts";
import type { DatabaseTable } from "./_types.ts";
import type { UserClaims } from "../auth/_types.ts";

/** Describe the actor's current workspace permissions. Entry points still
 * enforce their tool level or manifest mode for each operation. */
export function getDatabaseRowAccess(
  workspaceId: string,
  claims: UserClaims,
  table: Pick<
    DatabaseTable,
    "ownRowsOnly" | "editorsReadOnly" | "rowAccess" | "accessModes"
  > = {},
) {
  const workspaceAdmin =
    claims === "admin" ||
    claims.some(
      (claim) =>
        claim.organization_id === workspaceId &&
        claim.role === "workspace-admin",
    );
  const editor =
    claims !== "admin" &&
    claims.some(
      (claim) =>
        claim.organization_id === workspaceId && claim.role === "editor",
    );
  const modes = accessModesForTable(table);
  const readMode = workspaceAdmin
    ? "all"
    : editor
      ? modes.editorRead
      : modes.userRead;
  // A redacted filter can be evaluated only by RLS. Never substitute the
  // unrestricted legacy default for a missing comparison.
  const readRule: RowAccessRule | undefined =
    readMode === "filter"
      ? table.rowAccess?.[editor ? "editorRead" : "userRead"]
      : { mode: readMode };
  return {
    canEdit:
      workspaceAdmin ||
      (editor && modes.editorRead !== "none" && modes.editorWrite !== "none"),
    canViewAll: readMode === "all",
    readMode,
    readRule,
    workspaceAdmin,
  };
}
