import type { DatabaseColumn, DatabaseOptions } from "./_types.ts";
import { type HistoryEntry, changedColumns, readHistory } from "./_history.ts";
import { validateCells, validateColumnSet } from "./_validation.ts";
import { databaseError } from "./_errors.ts";
import { getDatabaseRows } from "./getDatabaseRows.ts";
import { isDeepStrictEqual } from "node:util";
import { validateRowAccess } from "./rowAccess.ts";
import {
  rowAutomationActivityIdSchema,
  undoDatabaseChangeSchema,
} from "./_schema.ts";
import { z } from "zod";

/** Revert only the changed definitions. Restore a deleted column beside
 * the closest surviving predecessor, preserving subsequent additions. */
async function invertColumns(
  tableId: string,
  current: DatabaseColumn[],
  entry: HistoryEntry,
  options: DatabaseOptions,
) {
  const next = [...current];
  const validate: DatabaseColumn[] = [];
  for (const { before, after } of changedColumns(
    entry.columns_before,
    entry.columns_after,
  )) {
    const id = (before ?? after)!.id;
    const index = next.findIndex((column) => column.id === id);
    if (!isDeepStrictEqual(next[index], after))
      throw new Error("DATABASE_CHANGED");
    if (!before) {
      next.splice(index, 1);
    } else if (after) {
      next[index] = before;
      validate.push(before);
    } else {
      const previous = entry.columns_before
        .slice(0, entry.columns_before.indexOf(before))
        .findLast((col) => next.some((c) => c.id === col.id));
      next.splice(
        next.findIndex((col) => col.id === previous?.id) + 1,
        0,
        before,
      );
    }
  }
  const rows = validate.length ? await getDatabaseRows(tableId, options) : [];
  try {
    validateColumnSet(next);
    for (const column of validate) {
      const active = current.find((c) => c.id === column.id)!;
      for (const row of rows) {
        const value = row.values[column.id];
        if (value === undefined) continue;
        if (
          column.type !== active.type ||
          (column.type === "link" &&
            column.targetTableId !== active.targetTableId)
        )
          throw new Error("DATABASE_CHANGED");
        validateCells([column], { [column.id]: value });
      }
    }
  } catch {
    throw new Error("DATABASE_CHANGED");
  }
  return next;
}

export async function undoDatabaseChange(
  input: z.infer<typeof undoDatabaseChangeSchema>,
  options: DatabaseOptions,
) {
  const request = undoDatabaseChangeSchema.parse(input);
  const { databaseId, tableId, changeId, scope } = request;
  const {
    entries: [entry],
    revision,
    columns,
    rowAccess,
    workspaceAdmin,
  } = await readHistory(request, options);
  if (!entry || (scope === "columns") !== (entry.operation === "columns"))
    throw new Error("DATABASE_CHANGED");

  const args = {
    p_database_id: databaseId,
    p_table_id: tableId,
    p_user_id: options.userId,
    p_agent_id: options.agentId,
    p_undo_of: changeId,
  };
  if (entry.operation === "columns") {
    if (!revision) throw new Error("NOT_AUTHORIZED");
    const next = await invertColumns(tableId, columns, entry, options);
    if (rowAccess) validateRowAccess(next, rowAccess);
    const { data, error } = await options.supabaseServiceRole.rpc(
      "replace_database_columns",
      {
        ...args,
        p_columns: next,
        p_revision: revision,
      },
    );
    if (error) throw databaseError(error);
    const id = z.uuid().parse(data);
    await options.notifyDatabaseChange?.(databaseId);
    return { id };
  }

  // Changes to unrelated fields are harmless. Never reinterpret an old
  // value as a different type, or as a link into a different table.
  try {
    for (const cell of entry.cells) {
      const column = columns.find((c) => c.id === cell.columnId);
      if (
        column?.type !== cell.type ||
        (cell.type === "link" && column.targetTableId !== cell.targetTableId)
      )
        throw new Error("DATABASE_CHANGED");
      validateCells([column], { [cell.columnId]: cell.before });
    }
  } catch {
    throw new Error("DATABASE_CHANGED");
  }
  const { data, error } = await options.supabaseServiceRole.rpc(
    "change_database_row",
    {
      ...args,
      p_activity_id: rowAutomationActivityIdSchema.parse(options.activityId),
      p_columns: columns,
      p_row_id: entry.row_id!,
      p_operation: "undo",
      p_workspace_admin: workspaceAdmin,
    },
  );
  if (error) throw databaseError(error);
  const { changeId: id } = z.object({ changeId: z.uuid() }).parse(data);
  await options.notifyDatabaseChange?.(databaseId);
  return { id };
}
