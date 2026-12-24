import type { DatabaseReader, WorkspaceDatabase } from "./_types.ts";
import { getDatabaseRows } from "./getDatabaseRows.ts";
import { getDatabases } from "./getDatabases.ts";
import { linkLabelColumn } from "./linkLabelColumn.ts";
import { mapTableDefinition } from "./_mappers.ts";
import { usesRowOwner } from "./rowAccess.ts";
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
    .from("visible_database_tables")
    .select(
      "id,name,columns,own_rows_only,editors_read_only,row_access,access_modes",
    )
    .eq("database_id", id)
    .order("created_at")
    .order("id");
  if (tableIds) query.in("id", z.array(z.uuid()).parse(tableIds));
  const { data } = await query.throwOnError();
  const definitions = data.map(({ id, name, ...definition }) => ({
    ...mapTableDefinition(definition),
    id: z.string().parse(id),
    name: z.string().parse(name),
  }));
  // Tabs and the column editor need all definitions. Only the active grid
  // and its direct link choices need records. Never widen a table allowlist.
  const active =
    definitions.find((table) => table.id === view?.tableId) ?? definitions[0];
  const visible = new Set([active?.id]);
  for (const column of active?.columns ?? []) {
    if (column.type === "link") visible.add(column.targetTableId);
  }
  const tables = await Promise.all(
    definitions.map(async (table) => {
      if (schemaOnly || (view && !visible.has(table.id)))
        return { ...table, rows: [] };
      const linkOnly = view && active?.id !== table.id;
      const rows = await getDatabaseRows(table.id, options, {
        includeOwner: !linkOnly && usesRowOwner(table),
      });
      if (!linkOnly) return { ...table, rows };
      // Other tabs supply choices, not entire rows, identities or leases.
      const label = linkLabelColumn(table.columns);
      return {
        ...table,
        rows: rows.map(({ id, values }) => ({
          id,
          values:
            label && values[label.id] != null
              ? { [label.id]: values[label.id]! }
              : {},
        })),
      };
    }),
  );
  return { ...database, tables };
}
