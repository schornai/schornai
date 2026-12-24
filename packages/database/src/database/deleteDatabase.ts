import type { DatabaseOptions } from "./_types.ts";
import { deleteDatabaseSchema } from "./_schema.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import type { z } from "zod";

export async function deleteDatabase(
  input: z.infer<typeof deleteDatabaseSchema>,
  options: DatabaseOptions,
) {
  const { databaseId } = deleteDatabaseSchema.parse(input);
  await requireDatabaseAccess(databaseId, "workspace", options);
  const { data, error } = await options.supabaseServiceRole
    .from("workspace_databases")
    .delete()
    .eq("id", databaseId)
    .select("id")
    .single();
  if (error || !data) throw new Error("DATABASE_DELETE_FAILED");
  await options.notifyDatabaseChange?.(databaseId);
  return data;
}
