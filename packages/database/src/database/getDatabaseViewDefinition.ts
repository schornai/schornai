import type { DatabaseReader } from "./_types.ts";
import { databaseColumnSchema } from "./_schema.ts";
import { databaseViewSchema } from "./views.ts";

export async function getDatabaseViewDefinition(
  { databaseId, tableId }: { databaseId: string; tableId: string },
  { supabase }: DatabaseReader,
) {
  const { data, error } = await supabase
    .from("visible_database_tables")
    .select("columns,views")
    .eq("database_id", databaseId)
    .eq("id", tableId)
    .maybeSingle();
  if (error || !data) throw new Error("NOT_AUTHORIZED");
  return {
    columns: databaseColumnSchema.array().parse(data.columns),
    views: databaseViewSchema.array().parse(data.views),
  };
}
