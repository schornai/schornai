import { databaseKanbanOrderSchema, kanbanColumnOrderSchema } from "./views.ts";
import type { DatabaseReader } from "./_types.ts";
import type { z } from "zod";

/** Linked lanes are projected for the reader, independently of visible cards. */
export async function getDatabaseKanbanColumns(
  input: z.infer<typeof databaseKanbanOrderSchema>,
  { supabase }: DatabaseReader,
) {
  const { databaseId, tableId, viewId } =
    databaseKanbanOrderSchema.parse(input);
  const { data, error } = await supabase.rpc("database_kanban_columns", {
    p_database_id: databaseId,
    p_table_id: tableId,
    p_view_id: viewId,
  });
  if (error || !data) throw new Error("NOT_AUTHORIZED");
  return kanbanColumnOrderSchema.parse(data);
}
