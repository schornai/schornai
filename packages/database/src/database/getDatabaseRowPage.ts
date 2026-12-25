import type { DatabaseReader } from "./_types.ts";
import { mapRow } from "./_mappers.ts";

const fields =
  "id,table_id,values,can_write,lock_user_id,lock_name,lock_avatar_url,lock_expires_at";

/** Reads a stable slice using the caller's RLS client. Callers with a
 * database or table allowlist must check the table before reading rows.
 * Only restricted tables request the owner's display data. */
export async function getDatabaseRowPage(
  tableId: string,
  {
    offset,
    limit,
    rowId,
    includeOwner,
    ownerId,
  }: {
    offset: number;
    limit: number;
    rowId?: string;
    includeOwner?: boolean;
    ownerId?: string;
  },
  { supabase }: DatabaseReader,
) {
  const rows = supabase.from("visible_database_rows");
  const query = (
    includeOwner
      ? rows.select(`${fields},owner_id,owner_name`)
      : rows.select(fields)
  )
    .eq("table_id", tableId)
    .order("created_at")
    .order("id");
  if (rowId) query.eq("id", rowId);
  if (ownerId !== undefined) query.eq("owner_id", ownerId);
  const { data } = await query.range(offset, offset + limit - 1).throwOnError();
  return data.map(mapRow);
}
