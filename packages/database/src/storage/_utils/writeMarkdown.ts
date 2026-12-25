import { MARKDOWN_FILE_EXTENSION } from "./toStorageObjectArray.ts";
import type { StorageSession } from "./StorageSession.ts";

/** Caller must hold the file lease and guard against interrupted writes. */
export async function writeMarkdown(
  path: string,
  markdown: string,
  session: StorageSession,
) {
  const { storagePath } = session.getStoragePath(
    path + MARKDOWN_FILE_EXTENSION,
  );
  session.abortSignal.throwIfAborted();
  const { error } = await session.supabaseStorage.upload(
    storagePath,
    markdown,
    { upsert: true, contentType: "text/markdown;charset=utf-8" },
  );
  if (error) throw error;
}
