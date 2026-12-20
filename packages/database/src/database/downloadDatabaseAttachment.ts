import { bucket, checkAttachmentPath } from "./_attachments.ts";
import type { DatabaseOptions } from "./_types.ts";
import { databaseTableSchema } from "./_schema.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";

/** A path alone is never a capability. Require a live cell reference in
 * the user's RLS scope before accessing private storage. */
export async function downloadDatabaseAttachment(
  input: { databaseId: string; tableId: string; path: string },
  options: DatabaseOptions,
) {
  const { databaseId, tableId } = databaseTableSchema.parse(input);
  const columnId = checkAttachmentPath(input.path, databaseId, tableId);
  await requireDatabaseAccess(databaseId, "user", options);
  const cell = await options.supabase
    .from("database_rows")
    .select("id,database_tables!inner(database_id)")
    .eq("table_id", tableId)
    .eq("database_tables.database_id", databaseId)
    .contains("values", { [columnId]: [{ path: input.path }] })
    .maybeSingle();
  if (cell.error || !cell.data)
    throw new Error("DATABASE_ATTACHMENT_DOWNLOAD_FAILED");
  const { data, error } = await options.supabaseServiceRole.storage
    .from(bucket)
    .download(input.path);
  if (error || !data) throw new Error("DATABASE_ATTACHMENT_DOWNLOAD_FAILED");
  return data;
}
