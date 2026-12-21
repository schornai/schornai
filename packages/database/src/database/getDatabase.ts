import type { DatabaseReader, WorkspaceDatabase } from "./_types.ts";
import { databaseColumnSchema } from "./_schema.ts";
import { getDatabaseRows } from "./getDatabaseRows.ts";
import { getDatabases } from "./getDatabases.ts";
import { z } from "zod";

export async function getDatabase(
  id: string,
  options: DatabaseReader,
  {
    tableIds,
    schemaOnly = false,
    view,
  }: {
    tableIds?: string[];
    schemaOnly?: boolean;
    view?: { tableId?: string };
  } = {},
): Promise<WorkspaceDatabase> {
  const [database] = await getDatabases(options, [id]);
  if (!database) throw new Error("NOT_AUTHORIZED");
  if (tableIds?.length === 0) return { ...database, tables: [] };
  const query = options.supabase
    .from("database_tables")
    .select("id,name,columns,own_rows_only,editors_read_only")
    .eq("database_id", id)
    .order("created_at")
    .order("id");
  if (tableIds) query.in("id", z.array(z.uuid()).parse(tableIds));
  const { data } = await query.throwOnError();
  const definitions = data.map(
    ({ id, name, columns, own_rows_only, editors_read_only }) => ({
      columns: z.array(databaseColumnSchema).parse(columns),
      editorsReadOnly: editors_read_only,
      id,
      name,
      ownRowsOnly: own_rows_only,
    }),
  );
  // Tabs and the column editor need all definitions. Only the active grid
  // and its direct link choices need records. Never widen a table allowlist.
  const active =
    definitions.find((table) => table.id === view?.tableId) ?? definitions[0];
  const visible = new Set([active?.id]);
  for (const column of active?.columns ?? []) {
    if (column.type === "link") visible.add(column.targetTableId);
  }
  const tables = await Promise.all(
    definitions.map(async (table) => ({
      ...table,
      rows:
        schemaOnly || (view && !visible.has(table.id))
          ? []
          : await getDatabaseRows(table.id, options, {
              includeOwner: table.ownRowsOnly,
            }),
    })),
  );
  return { ...database, tables };
}
