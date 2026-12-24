import type {
  DatabaseChange,
  DatabaseColumn,
  DatabaseOptions,
} from "./_types.ts";
import {
  cellValueSchema,
  columnTypeSchema,
  databaseColumnSchema,
  type getDatabaseChangesSchema,
  type undoDatabaseChangeSchema,
} from "./_schema.ts";
import { accessModesForTable } from "./rowAccess.ts";
import { isDeepStrictEqual } from "node:util";
import { requireDatabaseTableAccess } from "./requireDatabaseTableAccess.ts";
import { z } from "zod";

const historyEntry = z.object({
  id: z.uuid(),
  operation: z.enum(["add", "update", "delete", "columns"]),
  row_id: z.uuid().nullable(),
  row_label: z.string().nullable(),
  created_at: z.string(),
  user_id: z.uuid(),
  user_name: z.string(),
  agent_id: z.string().nullable(),
  agent_name: z.string().nullable(),
  cells: z.array(
    z.object({
      columnId: z.uuid(),
      name: z.string(),
      type: columnTypeSchema,
      targetTableId: z.uuid().nullable(),
      before: cellValueSchema,
      after: cellValueSchema,
    }),
  ),
  columns_before: z.array(databaseColumnSchema),
  columns_after: z.array(databaseColumnSchema),
  undo_of: z.uuid().nullable(),
  undone_by: z.uuid().nullable(),
});

export type HistoryEntry = z.infer<typeof historyEntry>;

/** History includes removed data. Check both the current role and the
 * table's membership in this database before using the server client.
 * A row-only tool must never be able to select a schema undo by its ID. */
export async function readHistory(
  input:
    | z.infer<typeof getDatabaseChangesSchema>
    | z.infer<typeof undoDatabaseChangeSchema>,
  options: DatabaseOptions,
) {
  const { databaseId, tableId, scope } = input;
  const operation =
    "changeId" in input
      ? scope === "columns"
        ? "column-write"
        : "row-write"
      : "history";
  const {
    columns,
    ownRowsOnly,
    revision,
    workspaceAdmin,
    rowAccess,
    accessModes,
  } = await requireDatabaseTableAccess(input, operation, options);
  const { editorRead } = accessModesForTable({
    accessModes,
    ownRowsOnly,
    rowAccess,
  });
  // History may contain removed values. Current cells cannot establish
  // whether an editor could read an earlier version of a filtered row.
  if (!workspaceAdmin && (editorRead === "none" || editorRead === "filter"))
    throw new Error("NOT_AUTHORIZED");
  const query = options.supabaseServiceRole
    .from("database_changes")
    .select(
      "id,operation,row_id,row_label,created_at,user_id,user_name,agent_id,agent_name,cells,columns_before,columns_after,undo_of,undone_by,database_tables!inner(database_id,own_rows_only)",
    )
    .eq("table_id", tableId)
    .eq("database_tables.database_id", databaseId);
  if (!workspaceAdmin) {
    // Match the access setting in the history query itself. A concurrent
    // switch to private rows must not expose an unfiltered history page.
    query.eq("database_tables.own_rows_only", ownRowsOnly);
    if (rowAccess || accessModes)
      query.eq("database_tables.row_access->editorRead->>mode", editorRead);
    else query.is("database_tables.row_access", null);
    if (editorRead === "own" && scope !== "columns") {
      // The owner survives deletion and need not be the last editor.
      if (scope === "rows") query.eq("row_owner_id", options.userId);
      else
        query.or(
          `operation.eq.columns,row_owner_id.eq.${z.uuid().parse(options.userId)}`,
        );
    }
  }
  if (scope === "rows") query.neq("operation", "columns");
  if (scope === "columns") query.eq("operation", "columns");
  if ("changeId" in input) {
    query.eq("id", input.changeId).is("undone_by", null);
  } else {
    const { offset = 0, limit = 50 } = input;
    query
      .order("ordinal", { ascending: false })
      .range(offset, offset + limit - 1);
  }
  const { data, error } = await query;
  if (error || !data) throw new Error("DATABASE_HISTORY_FAILED");
  return {
    columns,
    entries: historyEntry.array().parse(data),
    revision,
    rowAccess,
    workspaceAdmin,
  };
}

export function changedColumns(
  before: DatabaseColumn[],
  after: DatabaseColumn[],
): DatabaseChange["columns"] {
  const old = new Map(before.map((column) => [column.id, column]));
  const next = new Map(after.map((column) => [column.id, column]));
  const changes: DatabaseChange["columns"] = [];
  for (const id of new Set([...old.keys(), ...next.keys()])) {
    if (!isDeepStrictEqual(old.get(id), next.get(id)))
      changes.push({ before: old.get(id), after: next.get(id) });
  }
  return changes;
}
