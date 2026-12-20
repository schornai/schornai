import type { SchedulerOptions } from "../scheduler/_types.ts";

/** Trusted maintenance worker. Failed removals are rediscovered on the next run. */
export async function cleanupStorageHistory({ supabase }: SchedulerOptions) {
  const { data, error } = await supabase.rpc("expire_repository_versions");
  if (error || !data) throw new Error("HISTORY_EXPIRY_FAILED");
  for (const [bucket, objects] of Map.groupBy(
    data,
    (object) => object.bucket,
  )) {
    const removed = await supabase.storage
      .from(bucket)
      .remove(objects.map((object) => object.object_path));
    if (removed.error) throw new Error("HISTORY_CLEANUP_FAILED");
  }
}
