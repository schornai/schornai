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
  }: { tableIds?: string[]; schemaOnly?: boolean } = {},
): Promise<WorkspaceDatabase> {
  const [database] = await getDatabases(options, [id]);
  if (!database) throw new Error("NOT_AUTHORIZED");
  if (tableIds?.length === 0) return { ...database, tables: [] };
  const query = options.supabase
    .from("database_tables")
    .select("id,name,columns")
    .eq("database_id", id)
    .order("created_at")
    .order("id");
  if (tableIds) query.in("id", z.array(z.uuid()).parse(tableIds));
  const { data } = await query.throwOnError();
  const tables = await Promise.all(
    data.map(async (table) => ({
      ...table,
      columns: z.array(databaseColumnSchema).parse(table.columns),
      rows: schemaOnly ? [] : await getDatabaseRows(table.id, options),
    })),
  );
  return { ...database, tables };
}
