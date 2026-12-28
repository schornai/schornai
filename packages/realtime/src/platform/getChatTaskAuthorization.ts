import { limitPlatformClaims } from "@schornio/aibox-database/mcp/platformAccess";
import { getWorkspaces } from "@schornio/aibox-database/workspace/getWorkspaces";
import type { PlatformContext } from "./registry.ts";

/** Forward only the worker's rechecked job grants. Direct MCP and automation
 * callers start a job within their own consented access level. */
export async function getChatTaskAuthorization(context: PlatformContext) {
  if (context.chatTaskAuthorization) return context.chatTaskAuthorization;
  const { claims, level, supabase, databaseEditorWorkspaces } = context;
  const ids =
    claims === "admin" && level !== "admin"
      ? (await getWorkspaces({ supabase })).map((workspace) => workspace.id)
      : [];
  return {
    userClaims: limitPlatformClaims(claims, level, ids),
    databaseEditorWorkspaces,
  };
}
