import type { DatabaseOptions } from "./_types.ts";
import { databaseError } from "./_errors.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import { setDatabaseKanbanColumnsSchema } from "./views.ts";
import type { z } from "zod";

export async function setDatabaseKanbanColumns(
  input: z.infer<typeof setDatabaseKanbanColumnsSchema>,
  options: DatabaseOptions,
) {
  const { databaseId, tableId, viewId, groupColumnId, expectedOrder, order } =
    setDatabaseKanbanColumnsSchema.parse(input);
  await requireDatabaseAccess(databaseId, "workspace", options);
  // The grouping and its lanes can change independently of the view. Check
  // them and the reviewed order under the same lock as the replacement.
  const { error } = await options.supabaseServiceRole.rpc(
    "set_database_kanban_columns",
    {
      p_database_id: databaseId,
      p_expected_order: expectedOrder,
      p_group_column_id: groupColumnId,
      p_order: order,
      p_table_id: tableId,
      p_view_id: viewId,
    },
  );
  if (error) throw databaseError(error);
  await options.notifyDatabaseChange?.(databaseId);
  return { id: viewId };
}
