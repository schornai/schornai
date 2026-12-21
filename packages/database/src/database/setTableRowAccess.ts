import type { DatabaseOptions } from "./_types.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import { setTableRowAccessSchema } from "./_schema.ts";
import type { z } from "zod";

export async function setTableRowAccess(
  input: z.infer<typeof setTableRowAccessSchema>,
  options: DatabaseOptions,
) {
  const { databaseId, tableId, ownRowsOnly, editorsReadOnly } =
    setTableRowAccessSchema.parse(input);
  await requireDatabaseAccess(databaseId, "workspace", options);
  const { data, error } = await options.supabaseServiceRole
    .from("database_tables")
    .update({
      ...(editorsReadOnly !== undefined && {
        editors_read_only: editorsReadOnly,
      }),
      ...(ownRowsOnly !== undefined && { own_rows_only: ownRowsOnly }),
    })
    .eq("database_id", databaseId)
    .eq("id", tableId)
    .select("id")
    .single();
  if (error || !data) throw new Error("DATABASE_SAVE_FAILED");
  return data;
}
