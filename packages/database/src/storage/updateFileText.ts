import { captureVersion, publishChange } from "./_utils/repositoryHistory.ts";
import type { StorageRealtimeSession } from "./_types.ts";
import { inspect } from "./inspect.ts";
import {
  canStoreText,
  fileNeedsProcessing,
  isTextFile,
  textSourceMimeType,
} from "@schornio/aibox-package-utils/getFileTypeLabel";
import { validateStoragePath } from "./validatePath.ts";
import { removeFileIndex } from "./fileIndex.ts";
import { writeMarkdown } from "./_utils/writeMarkdown.ts";
import {
  MARKDOWN_FILE_EXTENSION,
  TEXT_WRITE_FILE_EXTENSION,
} from "./_utils/toStorageObjectArray.ts";
import {
  encodeBlob,
  readStorageBlob,
  readTextWriteJournal,
  restoreTextWriteJournal,
  type TextWriteJournal,
} from "./_utils/textWriteRecovery.ts";
import { recoverFileText } from "./recoverFileText.ts";
import {
  decodeTextSource,
  MAX_TEXT_BYTES,
  validateTextContent,
} from "./_utils/textSource.ts";

// Caller must authorize write access and hold the file lock. Omit expectedText only for intentional overwrites.
export async function updateFileText(
  {
    path,
    text,
    expectedText,
  }: { path: string; text: string; expectedText?: string },
  { session }: { session: StorageRealtimeSession },
) {
  path = validateStoragePath(path);
  if (!canStoreText(path)) throw new Error("FILE_NOT_EDITABLE");
  const size = validateTextContent(path, text);
  try {
    await recoverFileText(path, session);
  } catch {
    return { status: "recoveryRequired" as const };
  }
  const file = await inspect(path, session);
  if (!file?.file) throw new Error("FILE_NOT_FOUND");
  const known = isTextFile(path);
  if (!known && file.size > MAX_TEXT_BYTES)
    throw new Error("FILE_NOT_EDITABLE");
  // The source is the concurrency token. Two different documents may have
  // exactly the same extracted Markdown (for example after a script edit).
  const { storagePath } = session.getStoragePath(path);
  const storage = session.supabaseStorage;
  const signal = session.abortSignal;
  const original = await readStorageBlob(storagePath, storage, signal);
  if (!original) throw new Error("FILE_NOT_FOUND");
  const previous = known
    ? await original.text()
    : await decodeTextSource(original);
  if (previous === undefined) throw new Error("FILE_NOT_EDITABLE");
  if (
    expectedText !== undefined &&
    previous !== expectedText &&
    previous !== text
  )
    return { status: "conflict" as const };
  if (previous === text) return { status: "saved" as const, file };
  await captureVersion(session, path);
  const content = fileNeedsProcessing(path)
    ? undefined
    : { type: "markdown" as const, current: text };
  const updated = {
    ...file,
    size,
    type:
      content && file.type && (known || /^text\//i.test(file.type))
        ? file.type
        : textSourceMimeType(path),
    updatedAtISO: new Date().toISOString(),
    readableContent: content ? ("text" as const) : undefined,
  };
  const sidecar = await readStorageBlob(
    storagePath + MARKDOWN_FILE_EXTENSION,
    storage,
    signal,
  );
  const journal: TextWriteJournal = {
    version: 1,
    original: await encodeBlob(original),
    sidecar: sidecar ? await encodeBlob(sidecar) : null,
  };
  signal.throwIfAborted();
  const { error: backupError } = await storage.upload(
    storagePath + TEXT_WRITE_FILE_EXTENSION,
    JSON.stringify(journal),
    { upsert: false, contentType: "application/json" },
  );
  if (backupError) throw backupError;
  let written = false;
  try {
    // Readers and realtime clients must keep the previous version until commit.
    if (content) {
      await writeMarkdown(path, content.current, session);
    } else if (sidecar) {
      signal.throwIfAborted();
      const { error } = await storage.remove([
        storagePath + MARKDOWN_FILE_EXTENSION,
      ]);
      if (error) throw error;
    }
    signal.throwIfAborted();
    const { error } = await storage.update(
      storagePath,
      new Blob([text], { type: updated.type }),
    );
    if (error) throw error;
    written = true;
    signal.throwIfAborted();
    // Drop old search snippets under the same lease. Re-extraction and
    // indexing run asynchronously and can fail after this change commits.
    if (session.history)
      await removeFileIndex(path, session, session.history.supabase);
    signal.throwIfAborted();
    const { error: commitError } = await storage.remove([
      storagePath + TEXT_WRITE_FILE_EXTENSION,
    ]);
    if (commitError) throw commitError;
  } catch (error) {
    try {
      const pending = await readTextWriteJournal(storagePath, storage, signal);
      // A lost response to the final delete may still mean the write committed.
      if (!pending && written) {
        await publishChange(session, path);
        session.logAction({ state: "created", target: updated, content });
        return { status: "saved" as const, file: updated };
      }
      if (!pending) throw new Error("TEXT_WRITE_BACKUP_MISSING");
      await restoreTextWriteJournal(storagePath, pending, storage, signal);
    } catch {
      return { status: "recoveryRequired" as const };
    }
    throw error;
  }
  session.logAction({ state: "created", target: updated, content });
  await publishChange(session, path);
  return { status: "saved" as const, file: updated };
}
