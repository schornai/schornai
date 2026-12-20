import type { DatabaseReader } from "../database/_types.ts";

/** Table grants use the original table's UUID across installations. Keep the
 * local ID when replacing an existing table with that same origin. */
export async function getDatabaseTableOrigins(
  databaseId: string,
  { supabase }: DatabaseReader,
) {
  const tables = [];
  for (;;) {
    const { data, error } = await supabase
      .from("database_tables")
      .select("id,xrag_origin_id")
      .eq("database_id", databaseId)
      .order("id")
      .range(tables.length, tables.length + 499);
    if (error || !data) throw new Error("XRAG_REFERENCE_UNAVAILABLE");
    for (const table of data)
      tables.push({ id: table.id, originId: table.xrag_origin_id ?? table.id });
    if (data.length < 500) return tables;
  }
}
