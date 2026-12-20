import type { DatabaseReader } from "./_types.ts";
import { mapRow } from "./_mappers.ts";

/** Reads a stable slice using the caller's RLS client. Callers with a
 * database or table allowlist must check the table before reading rows. */
export async function getDatabaseRowPage(
  tableId: string,
  { offset, limit, rowId }: { offset: number; limit: number; rowId?: string },
  { supabase }: DatabaseReader,
) {
  const query = supabase
    .from("database_rows")
    .select(
      "id,table_id,values,lock_user_id,lock_name,lock_avatar_url,lock_expires_at",
    )
    .eq("table_id", tableId)
    .order("created_at")
    .order("id");
  if (rowId) query.eq("id", rowId);
  const { data } = await query.range(offset, offset + limit - 1).throwOnError();
  return data.map(mapRow);
}
