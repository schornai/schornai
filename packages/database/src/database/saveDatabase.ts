import type { DatabaseOptions } from "./_types.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import { requirePlatformAccess } from "../mcp/platformAccess.ts";
import { saveDatabaseSchema } from "./_schema.ts";
import type { z } from "zod";

export async function saveDatabase(
  input: z.infer<typeof saveDatabaseSchema>,
  options: DatabaseOptions,
) {
  const { id, name, workspaceId, description, color, icon } =
    saveDatabaseSchema.parse(input);
  requirePlatformAccess(
    options.claims,
    options.level ?? "admin",
    "workspace",
    workspaceId,
  );
  if (id) {
    const current = await requireDatabaseAccess(id, "workspace", options);
    if (current.organization_id !== workspaceId)
      throw new Error("DATABASE_WORKSPACE_IMMUTABLE");
  }
  const row = {
    color: color ?? null,
    description,
    icon: icon ?? null,
    name,
    organization_id: workspaceId,
    revision: crypto.randomUUID(),
  };
  const table = options.supabaseServiceRole.from("workspace_databases");
  const mutation = id
    ? table.update(row).eq("id", id).eq("organization_id", workspaceId)
    : table.insert(row);
  const { data, error } = await mutation.select("id").single();
  if (error || !data) throw new Error("DATABASE_SAVE_FAILED");
  await options.notifyDatabaseChange?.(data.id);
  return data;
}
