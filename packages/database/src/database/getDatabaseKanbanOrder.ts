import type { DatabaseReader } from "./_types.ts";
import { databaseKanbanOrderSchema } from "./views.ts";
import type { z } from "zod";

/** The authenticated RPC returns only IDs visible in this table and board. */
export async function getDatabaseKanbanOrder(
  input: z.infer<typeof databaseKanbanOrderSchema>,
  { supabase }: DatabaseReader,
) {
  const { databaseId, tableId, viewId } =
    databaseKanbanOrderSchema.parse(input);
  const { data, error } = await supabase.rpc("database_kanban_order", {
    p_database_id: databaseId,
    p_table_id: tableId,
    p_view_id: viewId,
  });
  if (error || !data) throw new Error("NOT_AUTHORIZED");
  return data;
}
