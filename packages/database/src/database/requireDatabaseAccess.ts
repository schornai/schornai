import type { DatabaseOptions } from "./_types.ts";
import { getDatabaseRowAccess } from "./getDatabaseRowAccess.ts";
import { requirePlatformAccess } from "../mcp/platformAccess.ts";

export async function requireDatabaseAccess(
  databaseId: string,
  level: "workspace" | "editor" | "user",
  options: DatabaseOptions,
) {
  const { data, error } = await options.supabase
    .from("visible_workspace_databases")
    .select("organization_id,revision")
    .eq("id", databaseId)
    .maybeSingle();
  if (error || !data?.organization_id) throw new Error("NOT_AUTHORIZED");
  requirePlatformAccess(
    options.claims,
    options.level ?? "admin",
    level,
    data.organization_id,
  );
  const { workspaceAdmin } = getDatabaseRowAccess(
    data.organization_id,
    options.claims,
  );
  if (workspaceAdmin && !data.revision) throw new Error("NOT_AUTHORIZED");
  return {
    organization_id: data.organization_id,
    revision: data.revision ?? undefined,
    workspaceAdmin,
  };
}
