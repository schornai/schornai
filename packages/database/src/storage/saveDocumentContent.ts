import { TRANSCRIPT_FILE_EXTENSION } from "./_utils/toStorageObjectArray.ts";
import { writeMarkdown } from "./_utils/writeMarkdown.ts";
import type {
  StorageFileContent,
  StorageObject,
  StorageRealtimeSession,
} from "./_types.ts";
import { getFileTextBackup } from "./getFileTextBackup.ts";

export async function saveDocumentContent(
  target: StorageObject,
  content: StorageFileContent,
  storageSession: StorageRealtimeSession,
) {
  try {
    if (
      await getFileTextBackup(
        storageSession.getStoragePath(target.path).storagePath,
        {
          storage: storageSession.supabaseStorage,
          signal: storageSession.abortSignal,
        },
      )
    )
      throw new Error("TEXT_WRITE_RECOVERY_REQUIRED");
    if (content?.type === "markdown")
      await writeMarkdown(target.path, content.current, storageSession);

    if (content?.type === "transcript") {
      const { storagePath } = storageSession.getStoragePath(
        `${target.path}${TRANSCRIPT_FILE_EXTENSION}`,
      );

      storageSession.abortSignal?.throwIfAborted();
      const { error } = await storageSession.supabaseStorage.upload(
        storagePath,
        JSON.stringify(content),
        { upsert: true },
      );

      if (error) throw error;
    }

    storageSession.logAction({
      content,
      state: "created",
      target,
    });
    return true;
  } catch (error) {
    storageSession.logAction({
      message: String(error),
      state: "error",
      target,
    });
    return false;
  }
}
