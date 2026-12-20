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
import { getDatabaseColumns } from "./getDatabaseColumns.ts";
import { isDeepStrictEqual } from "node:util";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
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
  const level =
    "changeId" in input && scope === "columns" ? "workspace" : "editor";
  const { revision } = await requireDatabaseAccess(databaseId, level, options);
  const columns = await getDatabaseColumns(input, options);
  const query = options.supabaseServiceRole
    .from("database_changes")
    .select(
      "id,operation,row_id,row_label,created_at,user_id,user_name,agent_id,agent_name,cells,columns_before,columns_after,undo_of,undone_by",
    )
    .eq("table_id", tableId);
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
  return { entries: historyEntry.array().parse(data), revision, columns };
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
