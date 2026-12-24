import type { DatabaseReader } from "./_types.ts";

/** Only an authoritative, successful RPC can confirm loss of access. */
export class DatabaseAccessDeniedError extends Error {
  constructor() {
    super("NOT_AUTHORIZED");
  }
}

/** These opaque keys describe only the requesting user's current projection.
 * The global database revision also observes private edits and is never sent. */
export async function getDatabaseVisibleRevision(
  databaseId: string,
  { supabase }: DatabaseReader,
  tableId?: string,
) {
  const { data, error } = await supabase.rpc("database_visible_revision", {
    p_database_id: databaseId,
    p_table_id: tableId,
  });
  if (!error && data === null) throw new DatabaseAccessDeniedError();
  if (error || !data) throw new Error("NOT_AUTHORIZED");
  return data;
}
