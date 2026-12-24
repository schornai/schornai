import type { DatabaseOptions } from "./_types.ts";
import type { deleteColumnSchema, saveColumnSchema } from "./_schema.ts";
import {
  validateCells,
  validateColumn,
  validateColumnSet,
} from "./_validation.ts";
import { databaseError } from "./_errors.ts";
import { getDatabaseRows } from "./getDatabaseRows.ts";
import { isDeepStrictEqual } from "node:util";
import { requireDatabaseTableAccess } from "./requireDatabaseTableAccess.ts";
import { validateRowAccess } from "./rowAccess.ts";
import type { z } from "zod";

export async function replaceDatabaseColumns(
  change: z.infer<typeof saveColumnSchema> | z.infer<typeof deleteColumnSchema>,
  options: DatabaseOptions,
) {
  const { databaseId, tableId, expectedColumn } = change;
  const { columns, revision, rowAccess } = await requireDatabaseTableAccess(
    change,
    "column-write",
    options,
  );
  if (!revision) throw new Error("NOT_AUTHORIZED");
  const existingId = "column" in change ? change.column.id : change.columnId;
  const id = existingId ?? crypto.randomUUID();
  const index = columns.findIndex((c) => c.id === id);
  // Compare the definition the caller saw before editing. The revision passed
  // to SQL covers concurrent writes between this read and the commit.
  const previous = columns[index];
  if ((existingId && !previous) || !isDeepStrictEqual(previous, expectedColumn))
    throw new Error("DATABASE_CHANGED");
  if ("column" in change) {
    const column = { ...change.column, id };
    const { newTimeColumnName } = change;
    validateColumn(column);
    const position = previous ? index : columns.length;
    if (newTimeColumnName) {
      if (column.timeColumnId) throw new Error("DATABASE_INVALID_COLUMN");
      const timeColumnId = crypto.randomUUID();
      columns[position] = { ...column, timeColumnId };
      columns.splice(position + 1, 0, {
        id: timeColumnId,
        name: newTimeColumnName,
        type: "time",
      });
    } else columns[position] = column;
    validateColumnSet(columns);
    if (previous) {
      const rows = await getDatabaseRows(tableId, options);
      for (const row of rows) {
        const value = row.values[id];
        if (value === undefined) continue;
        if (
          previous.type !== column.type ||
          (column.type === "link" &&
            previous.targetTableId !== column.targetTableId)
        )
          throw new Error("DATABASE_INVALID_COLUMN");
        validateCells([column], { [id]: value });
      }
    }
  } else {
    columns.splice(index, 1);
    for (const column of columns)
      if (column.timeColumnId === id) delete column.timeColumnId;
  }
  if (rowAccess) validateRowAccess(columns, rowAccess);
  const { error } = await options.supabaseServiceRole.rpc(
    "replace_database_columns",
    {
      p_agent_id: options.agentId,
      p_user_id: options.userId,
      p_columns: columns,
      p_database_id: databaseId,
      p_removed_id: "columnId" in change ? id : undefined,
      p_revision: revision,
      p_table_id: tableId,
    },
  );
  if (error) throw databaseError(error);
  await options.notifyDatabaseChange?.(databaseId);
  return { id };
}
