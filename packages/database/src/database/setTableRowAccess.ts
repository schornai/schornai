import type { DatabaseOptions } from "./_types.ts";
import { getDatabaseTableDefinition } from "./getDatabaseTableDefinition.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import { setTableRowAccessSchema } from "./_schema.ts";
import { validateRowAccess } from "./rowAccess.ts";
import type { z } from "zod";

export async function setTableRowAccess(
  input: z.infer<typeof setTableRowAccessSchema>,
  options: DatabaseOptions,
) {
  const { databaseId, tableId, ownRowsOnly, editorsReadOnly, rowAccess } =
    setTableRowAccessSchema.parse(input);
  await requireDatabaseAccess(databaseId, "workspace", options);
  if (rowAccess) {
    const { columns } = await getDatabaseTableDefinition(
      { databaseId, tableId },
      options,
    );
    validateRowAccess(columns, rowAccess);
  }
  const query = options.supabaseServiceRole
    .from("database_tables")
    .update({
      ...(rowAccess && { row_access: rowAccess }),
      ...(editorsReadOnly !== undefined && {
        editors_read_only: editorsReadOnly,
      }),
      ...(ownRowsOnly !== undefined && { own_rows_only: ownRowsOnly }),
    })
    .eq("database_id", databaseId)
    .eq("id", tableId);
  // An old client must never replace a custom rule, including on a racing save.
  if (!rowAccess) query.is("row_access", null);
  const { data, error } = await query.select("id").single();
  if (error || !data) throw new Error("DATABASE_SAVE_FAILED");
  await options.notifyDatabaseChange?.(databaseId);
  return data;
}
