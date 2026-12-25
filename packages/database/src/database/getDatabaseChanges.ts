import type { CellValue, DatabaseChange, DatabaseOptions } from "./_types.ts";
import { type HistoryEntry, changedColumns, readHistory } from "./_history.ts";
import { getDatabaseChangesSchema } from "./_schema.ts";
import { z } from "zod";

// The history uses privileged reads for undo. A historical link, however,
// may now point to a deleted or private row. Check only its ID and original
// table through the reader's RLS client, in bounded PostgREST requests.
async function visibleLinks(
  entries: HistoryEntry[],
  { supabase }: DatabaseOptions,
) {
  const targets = new Set<string>();
  for (const entry of entries)
    for (const cell of entry.cells) {
      if (cell.type !== "link" || !cell.targetTableId) continue;
      for (const value of [cell.before, cell.after])
        if (typeof value === "string" && z.uuid().safeParse(value).success)
          targets.add(value);
    }
  const ids = [...targets];
  const tables = new Map<string, string>();
  for (let offset = 0; offset < ids.length; offset += 100) {
    const { data, error } = await supabase
      .from("database_rows")
      .select("id,table_id")
      .in("id", ids.slice(offset, offset + 100));
    if (error || !data) throw new Error("DATABASE_HISTORY_FAILED");
    for (const row of data) tables.set(row.id, row.table_id);
  }
  return tables;
}

export async function getDatabaseChanges(
  input: z.infer<typeof getDatabaseChangesSchema>,
  options: DatabaseOptions,
): Promise<DatabaseChange[]> {
  const { entries } = await readHistory(
    getDatabaseChangesSchema.parse(input),
    options,
  );
  const links = await visibleLinks(entries, options);
  function displayValue(
    cell: HistoryEntry["cells"][number],
    value: CellValue,
  ): CellValue {
    if (cell.type === "link")
      return typeof value === "string" &&
        links.get(value) === cell.targetTableId
        ? value
        : null;
    if (Array.isArray(value))
      return value.map((item) => (typeof item === "string" ? item : item.name));
    return value;
  }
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
    cells: entry.cells.map((cell) => ({
      columnId: cell.columnId,
      name: cell.name,
      before: displayValue(cell, cell.before),
      after: displayValue(cell, cell.after),
    })),
    columns: changedColumns(entry.columns_before, entry.columns_after),
    undoOf: entry.undo_of ?? undefined,
    undoneBy: entry.undone_by ?? undefined,
  }));
}
