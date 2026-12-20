import type { SchedulerOptions } from "../scheduler/_types.ts";
import { bucket } from "./_attachments.ts";

/** Server-only. Expired, detached paths cannot be reused. Leave them queued
 * when Storage fails so that the scheduler can safely retry cleanup. */
export async function cleanupDatabaseAttachments({
  supabase,
}: SchedulerOptions) {
  const { data, error } = await supabase
    .from("database_attachments")
    .select("path")
    .is("row_id", null)
    .lt("expires_at", "now")
    .order("expires_at")
    .limit(100);
  if (error || !data) throw new Error("DATABASE_ATTACHMENT_CLEANUP_FAILED");
  if (!data.length) return;
  const paths = data.map((file) => file.path);
  const removed = await supabase.storage.from(bucket).remove(paths);
  if (removed.error) throw new Error("DATABASE_ATTACHMENT_CLEANUP_FAILED");
  const deleted = await supabase
    .from("database_attachments")
    .delete()
    .in("path", paths);
  if (deleted.error) throw new Error("DATABASE_ATTACHMENT_CLEANUP_FAILED");
}
