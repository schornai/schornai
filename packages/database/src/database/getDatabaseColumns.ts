import type { DatabaseReader } from "./_types.ts";
import { databaseColumnSchema } from "./_schema.ts";
import { z } from "zod";

export async function getDatabaseColumns(
  { databaseId, tableId }: { databaseId: string; tableId: string },
  { supabase }: DatabaseReader,
) {
  const { data, error } = await supabase
    .from("database_tables")
    .select("columns")
    .eq("id", tableId)
    .eq("database_id", databaseId)
    .maybeSingle();
  if (error || !data) throw new Error("NOT_AUTHORIZED");
  return z.array(databaseColumnSchema).parse(data.columns);
}
