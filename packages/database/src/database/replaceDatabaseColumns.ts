import type { DatabaseColumn, DatabaseOptions } from "./_types.ts";
import { validateCells, validateColumn } from "./_validation.ts";
import { databaseError } from "./_errors.ts";
import { getDatabaseColumns } from "./getDatabaseColumns.ts";
import { getDatabaseRows } from "./getDatabaseRows.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";

export async function replaceDatabaseColumns(
  { databaseId, tableId }: { databaseId: string; tableId: string },
  change: { column: DatabaseColumn; create: boolean } | { removeId: string },
  options: DatabaseOptions,
) {
  const { revision } = await requireDatabaseAccess(
    databaseId,
    "workspace",
    options,
  );
  const columns = await getDatabaseColumns({ databaseId, tableId }, options);
  const id = "column" in change ? change.column.id : change.removeId;
  const index = columns.findIndex((c) => c.id === id);
  if ("column" in change) {
    const { column, create } = change;
    if (index < 0 !== create) throw new Error("DATABASE_CHANGED");
    if (columns.some((c) => c.id !== id && c.name === column.name))
      throw new Error("DATABASE_DUPLICATE_COLUMN");
    validateColumn(column);
    if (create) columns.push(column);
    else {
      const previous = columns[index]!;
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
      columns[index] = column;
    }
  } else {
    if (index < 0) throw new Error("DATABASE_CHANGED");
    columns.splice(index, 1);
  }
  const { error } = await options.supabaseServiceRole.rpc(
    "replace_database_columns",
    {
      p_columns: columns,
      p_database_id: databaseId,
      p_removed_id: "removeId" in change ? id : undefined,
      p_revision: revision,
      p_table_id: tableId,
    },
  );
  if (error) throw databaseError(error);
  return { id };
}
