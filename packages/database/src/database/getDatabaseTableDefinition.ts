import type { DatabaseReader } from "./_types.ts";
import { databaseColumnSchema } from "./_schema.ts";
import { z } from "zod";

export async function getDatabaseTableDefinition(
  { databaseId, tableId }: { databaseId: string; tableId: string },
  { supabase }: DatabaseReader,
) {
  const { data, error } = await supabase
    .from("database_tables")
    .select("columns,own_rows_only,editors_read_only")
    .eq("id", tableId)
    .eq("database_id", databaseId)
    .maybeSingle();
  if (error || !data) throw new Error("NOT_AUTHORIZED");
  return {
    columns: z.array(databaseColumnSchema).parse(data.columns),
    editorsReadOnly: data.editors_read_only,
    ownRowsOnly: data.own_rows_only,
  };
}
