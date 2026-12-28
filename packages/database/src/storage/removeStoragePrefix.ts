import type { SchedulerOptions } from "../scheduler/_types.ts";
import { z } from "zod";

export const storageCleanupSchema = z.object({
  bucket: z.enum([
    "database_files",
    "repository-uploads",
    "user_avatars",
    "xrag-exports",
    "activity_files",
  ]),
  root: z
    .string()
    .min(1)
    .regex(/^[^/\\]+$/)
    .refine((id) => id !== "." && id !== ".."),
});

/** Trusted scheduler only, after the owning account, workspace or activity
 * has been deleted. Always read the first remaining batch, including nested
 * paths. Removing Storage metadata directly would orphan the actual files. */
export async function removeStoragePrefix(
  bucket: z.infer<typeof storageCleanupSchema>["bucket"] | "realtime_files",
  root: string,
  { supabase, signal }: SchedulerOptions & { signal: AbortSignal },
) {
  storageCleanupSchema.shape.root.parse(root);
  let previousFirst: string | undefined;
  for (;;) {
    signal.throwIfAborted();
    const { data, error } = await supabase.rpc("list_storage_cleanup_batch", {
      p_bucket: bucket,
      p_root: root,
    });
    if (error || !data) throw new Error("STORAGE_CLEANUP_LIST_FAILED");
    if (!data.length) return;
    const paths = data.map(({ name }) => name);
    if (
      paths[0] === previousFirst ||
      paths.some((path) => !path.startsWith(root + "/"))
    )
      throw new Error("STORAGE_CLEANUP_FAILED");
    previousFirst = paths[0];
    signal.throwIfAborted();
    const removed = await supabase.storage.from(bucket).remove(paths);
    if (removed.error) throw new Error("STORAGE_CLEANUP_FAILED");
  }
}
