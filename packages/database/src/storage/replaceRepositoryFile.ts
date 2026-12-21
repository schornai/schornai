import type { StorageRealtimeSession } from "./_types.ts";
import { inspect } from "./inspect.ts";
import { installRepositoryFile } from "./installRepositoryFile.ts";
import { validateStoragePath } from "./validatePath.ts";

/** Server only. Caller must authorize the repository for writing and hold the
 * exact file lease. Stage under the caller's RLS policy, like a browser upload.
 * The installer saves history, clears old extracts and rolls back failed uploads. */
export async function replaceRepositoryFile(
  {
    path,
    file,
    expectedUpdatedAtISO,
  }: {
    path: string;
    file: Blob;
    expectedUpdatedAtISO: string;
  },
  { session }: { session: StorageRealtimeSession },
) {
  if (session.storage.type !== "documentRepository" || !session.history)
    throw new Error("REPOSITORY_REQUIRED");
  path = validateStoragePath(path);
  const current = await inspect(path, session);
  if (!current?.file || current.updatedAtISO !== expectedUpdatedAtISO)
    throw new Error("FILE_CHANGED");
  const uploadId = crypto.randomUUID();
  const key = session.getStoragePath(uploadId + "/" + path).storagePath;
  session.abortSignal.throwIfAborted();
  const { error } = await session.history.supabase.storage
    .from("repository-uploads")
    .upload(key, file, { upsert: false });
  if (error) throw new Error("FILE_STAGE_FAILED");
  const saved = await installRepositoryFile(session, { path, uploadId });
  if (!saved) throw new Error("FILE_CHANGED");
  return saved;
}
