import type { DatabaseOptions } from "./_types.ts";
import { addTableSchema } from "./_schema.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import { validateRowAccess } from "./rowAccess.ts";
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
    rowAccess,
  } = addTableSchema.parse(input);
  await requireDatabaseAccess(databaseId, "workspace", options);
  if (rowAccess) validateRowAccess([], rowAccess);
  const { data, error } = await options.supabaseServiceRole
    .from("database_tables")
    .insert({
      database_id: databaseId,
      name,
      ...(rowAccess
        ? { row_access: rowAccess }
        : {
            editors_read_only: editorsReadOnly,
            own_rows_only: ownRowsOnly,
          }),
    })
    .select("id")
    .single();
  if (error || !data) throw new Error("DATABASE_TABLE_CREATE_FAILED");
  await options.notifyDatabaseChange?.(databaseId);
  return data;
}
