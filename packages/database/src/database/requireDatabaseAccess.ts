import type { DatabaseOptions } from "./_types.ts";
import { requirePlatformAccess } from "../mcp/platformAccess.ts";

export async function requireDatabaseAccess(
  databaseId: string,
  level: "workspace" | "editor" | "user",
  options: DatabaseOptions,
) {
  const { data, error } = await options.supabase
    .from("workspace_databases")
    .select("organization_id,revision")
    .eq("id", databaseId)
    .maybeSingle();
  if (error || !data) throw new Error("NOT_AUTHORIZED");
  requirePlatformAccess(
    options.claims,
    options.level ?? "admin",
    level,
    data.organization_id,
  );
  return data;
}
