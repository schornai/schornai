import type { DatabaseCatalog, DatabaseReader } from "./_types.ts";
import { mapDatabase } from "./_mappers.ts";
import { z } from "zod";

/** Metadata only. Agent configuration must not load table contents. */
export async function getDatabaseCatalog(
  { supabase }: DatabaseReader,
  ids?: string[],
): Promise<DatabaseCatalog> {
  if (ids?.length === 0) return [];
  const query = supabase
    .from("workspace_databases")
    .select(
      "id,organization_id,name,description,color,icon,database_tables(id,name,editors_read_only)",
    )
    .order("name");
  if (ids) query.in("id", z.array(z.uuid()).parse(ids));
  const { data } = await query.throwOnError();
  return data.map((row) => ({
    ...mapDatabase(row),
    tables: row.database_tables.map(({ id, name, editors_read_only }) => ({
      editorsReadOnly: editors_read_only,
      id,
      name,
    })),
  }));
}
