import type { DatabaseReader } from "./_types.ts";
import { mapTableDefinition } from "./_mappers.ts";

export async function getDatabaseTableDefinition(
  { databaseId, tableId }: { databaseId: string; tableId: string },
  { supabase }: DatabaseReader,
) {
  const { data, error } = await supabase
    .from("visible_database_tables")
    .select("columns,own_rows_only,editors_read_only,row_access,access_modes")
    .eq("id", tableId)
    .eq("database_id", databaseId)
    .maybeSingle();
  if (error || !data) throw new Error("NOT_AUTHORIZED");
  return mapTableDefinition(data);
}
