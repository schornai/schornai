import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { getWorkerClaims } from "@schornio/aibox-database/auth/getWorkerClaims";
import { deleteUser as removeUser } from "@schornio/aibox-database/user/deleteUser";
import { deleteWorkspace as removeWorkspace } from "@schornio/aibox-database/workspace/deleteWorkspace";
import { toggleAdmin as changeAdmin } from "@schornio/aibox-database/user/toggleAdmin";
import { notifyDatabaseChange } from "./notifyDatabaseChange.ts";
import { deleteSSOProvider as removeProvider } from "@schornio/aibox-database/sso/deleteSSOProvider";
import { redeemPasswordResetKey as resetPassword } from "@schornio/aibox-database/user/redeemPasswordResetKey";
import { saveSSOAttributeMapping as saveMapping } from "@schornio/aibox-database/sso/saveSSOAttributeMapping";
import { updateWorkspaceAutoJoin as setAutoJoin } from "@schornio/aibox-database/workspace/updateWorkspaceAutoJoin";
import { updateWorkspaceDescription as setDescription } from "@schornio/aibox-database/workspace/updateWorkspaceDescription";
import { updateWorkspaceDocumentation as setDocumentation } from "@schornio/aibox-database/workspace/updateWorkspaceDocumentation";
import { updateUserPermission as setPermission } from "@schornio/aibox-database/user/updateUserPermission";
import { updateWorkspaceSSOMapping as setWorkspaceMapping } from "@schornio/aibox-database/workspace/updateWorkspaceSSOMapping";

/** Web actions and platform tools authorize these writes before calling them.
 * Only a completed change can invalidate the access of existing sessions. */
function recheckAccessAfter<Args extends unknown[]>(
  write: (...args: Args) => Promise<void | boolean>,
) {
  return async (...args: Args) => {
    if ((await write(...args)) !== false) await notifyDatabaseChange();
  };
}

export const toggleAdmin = recheckAccessAfter(changeAdmin);
export const updateUserPermission = recheckAccessAfter(setPermission);
export const updateWorkspaceAutoJoin = recheckAccessAfter(setAutoJoin);
export const updateWorkspaceSSOMapping =
  recheckAccessAfter(setWorkspaceMapping);
// Both write organizations.description, which also holds the SAML admin
// mapping. Its database trigger invalidates existing SSO claims.
export const updateWorkspaceDescription = recheckAccessAfter(setDescription);
export const updateWorkspaceDocumentation =
  recheckAccessAfter(setDocumentation);
export const deleteSSOProvider = recheckAccessAfter(removeProvider);
export const saveSSOAttributeMapping = recheckAccessAfter(saveMapping);
export const redeemPasswordResetKey = recheckAccessAfter(resetPassword);

type DeletionContext = { actorId: string; supabaseServiceRole: SupabaseClient };

// A session or a pending tool approval can outlive the caller's admin role.
// Both entry points have checked the original admin grant before this recheck.
function deleteAsCurrentAdmin(
  write: (id: string, context: DeletionContext) => Promise<void>,
) {
  return recheckAccessAfter(async (id: string, context: DeletionContext) => {
    const claims = await getWorkerClaims(context.actorId, "admin", context);
    if (claims !== "admin") throw new Error("NOT_AUTHORIZED");
    await write(id, context);
  });
}

export const deleteUser = deleteAsCurrentAdmin(removeUser);
export const deleteWorkspace = deleteAsCurrentAdmin(removeWorkspace);
