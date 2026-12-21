import type { DatabaseOptions } from "./_types.ts";
import { addTableSchema } from "./_schema.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import type { z } from "zod";

export async function addTable(
  input: z.infer<typeof addTableSchema>,
  options: DatabaseOptions,
) {
  const {
    databaseId,
    editorsReadOnly = false,
    name,
    ownRowsOnly = false,
  } = addTableSchema.parse(input);
  await requireDatabaseAccess(databaseId, "workspace", options);
  const { data, error } = await options.supabaseServiceRole
    .from("database_tables")
    .insert({
      database_id: databaseId,
      editors_read_only: editorsReadOnly,
      name,
      own_rows_only: ownRowsOnly,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error("DATABASE_TABLE_CREATE_FAILED");
  return data;
}
