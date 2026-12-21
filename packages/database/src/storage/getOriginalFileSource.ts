import { getFileTextBackup } from "./getFileTextBackup.ts";
import type { StorageSession } from "./_utils/StorageSession.ts";

/** Server-only. The caller must authorize the file and pass a user-scoped
 * session. Never send the signed URL to embedded content or log it. */
export async function getOriginalFileSource(
  path: string,
  session: StorageSession,
) {
  const { storagePath } = session.getStoragePath(path);
  const backup = await getFileTextBackup(storagePath, {
    storage: session.supabaseStorage,
    signal: session.abortSignal,
  });
  if (backup) return backup.blob ? { blob: backup.blob } : undefined;
  const { data, error } = await session.supabaseStorage.createSignedUrl(
    storagePath,
    60,
  );
  return !error && data ? { signedUrl: data.signedUrl } : undefined;
}
