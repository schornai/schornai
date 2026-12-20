import type { DatabaseChange, DatabaseOptions } from "./_types.ts";
import { changedColumns, readHistory } from "./_history.ts";
import { getDatabaseChangesSchema } from "./_schema.ts";
import type { z } from "zod";

export async function getDatabaseChanges(
  input: z.infer<typeof getDatabaseChangesSchema>,
  options: DatabaseOptions,
): Promise<DatabaseChange[]> {
  const { entries } = await readHistory(
    getDatabaseChangesSchema.parse(input),
    options,
  );
  return entries.map((entry) => ({
    id: entry.id,
    operation: entry.operation,
    rowId: entry.row_id ?? undefined,
    rowLabel: entry.row_label ?? undefined,
    createdAt: entry.created_at,
    userId: entry.user_id,
    userName: entry.user_name,
    agentId: entry.agent_id ?? undefined,
    agentName: entry.agent_name ?? undefined,
    cells: entry.cells.map(({ columnId, name, before, after }) => ({
      columnId,
      name,
      before,
      after,
    })),
    columns: changedColumns(entry.columns_before, entry.columns_after),
    undoOf: entry.undo_of ?? undefined,
    undoneBy: entry.undone_by ?? undefined,
  }));
}
