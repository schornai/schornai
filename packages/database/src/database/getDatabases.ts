import type { DatabaseReader } from "./_types.ts";
import { mapDatabase } from "./_mappers.ts";
import { z } from "zod";

export async function getDatabases(
  { supabase }: DatabaseReader,
  ids?: string[],
) {
  if (ids?.length === 0) return [];
  const query = supabase
    .from("workspace_databases")
    .select("id,organization_id,name,description,color,icon")
    .order("name");
  if (ids) query.in("id", z.array(z.uuid()).parse(ids));
  const { data } = await query.throwOnError();
  return data.map(mapDatabase);
}
