import type { SchedulerOptions } from "../scheduler/_types.ts";
import { bucket } from "./_attachments.ts";

/** Server-only. Keep previous versions private until their table is deleted.
 * Leave unreferenced paths queued when Storage fails so cleanup can retry. */
export async function cleanupDatabaseAttachments({
  supabase,
}: SchedulerOptions) {
  const { data, error } = await supabase
    .from("database_attachments")
    .select("path")
    .is("row_id", null)
    .is("history_table_id", null)
    .lt("expires_at", "now")
    .order("expires_at")
    .limit(100);
  if (error || !data) throw new Error("DATABASE_ATTACHMENT_CLEANUP_FAILED");
  if (!data.length) return;
  // Wait for any in-flight row save and recheck both references under the
  // update lock. Only permanently expired, detached paths may leave Storage.
  const expired = await supabase
    .from("database_attachments")
    .update({ expires_at: "-infinity" })
    .in(
      "path",
      data.map((file) => file.path),
    )
    .is("row_id", null)
    .is("history_table_id", null)
    .lt("expires_at", "now")
    .select("path");
  if (expired.error || !expired.data)
    throw new Error("DATABASE_ATTACHMENT_CLEANUP_FAILED");
  if (!expired.data.length) return;
  const paths = expired.data.map((file) => file.path);
  const removed = await supabase.storage.from(bucket).remove(paths);
  if (removed.error) throw new Error("DATABASE_ATTACHMENT_CLEANUP_FAILED");
  const deleted = await supabase
    .from("database_attachments")
    .delete()
    .in("path", paths);
  if (deleted.error) throw new Error("DATABASE_ATTACHMENT_CLEANUP_FAILED");
}
