import type { SupabaseClient } from "../../_shared/_types.ts";
import { getCurrentUser } from "../../user/getCurrentUser.ts";
import type { StorageSession } from "./StorageSession.ts";
import { listStorageRows } from "./listStorageRows.ts";
import {
  MARKDOWN_FILE_EXTENSION,
  TRANSCRIPT_FILE_EXTENSION,
  TEXT_WRITE_FILE_EXTENSION,
} from "./toStorageObjectArray.ts";
import { validateStoragePath } from "../validatePath.ts";

export const archiveBucket = "repository-versions";
export const fileParts = [
  "",
  MARKDOWN_FILE_EXTENSION,
  TRANSCRIPT_FILE_EXTENSION,
];

/** Only attach to server sessions after authorizing the exact destination.
 * Worker identity comes from the same trusted context as the signed client. */
export type StorageHistoryWriter = {
  supabase: SupabaseClient;
  createServiceClient: () => SupabaseClient;
  userId?: string;
  agentId?: string;
};

/** Caller owns the lease. Copy through Storage so large originals never enter
 * Postgres. An incomplete copy is unreferenced and expires automatically. */
export async function captureVersion(session: StorageSession, path: string) {
  if (session.storage.type !== "documentRepository") return;
  const writer = session.history;
  if (!writer) throw new Error("HISTORY_WRITER_REQUIRED");
  const { storagePath } = session.getStoragePath(validateStoragePath(path));
  const split = storagePath.lastIndexOf("/");
  const name = storagePath.slice(split + 1);
  const rows = await listStorageRows(
    storagePath.slice(0, split),
    session,
    name,
  );
  const exists = (suffix: string) =>
    rows.some((row) => row.metadata && row.name === name + suffix);
  if (!exists("")) return;
  if (exists(TEXT_WRITE_FILE_EXTENSION))
    throw new Error("TEXT_WRITE_RECOVERY_REQUIRED");
  const parts = fileParts.filter(exists);
  const id = crypto.randomUUID();
  const service = writer.createServiceClient();
  for (const suffix of parts) {
    session.abortSignal.throwIfAborted();
    const copied = await service.storage
      .from(session.storageName)
      .copy(storagePath + suffix, id + "/file" + suffix, {
        destinationBucket: archiveBucket,
      });
    if (copied.error) throw new Error("FILE_VERSION_COPY_FAILED");
  }
  session.abortSignal.throwIfAborted();
  const saved = await service.rpc("capture_repository_version", {
    p_repository: session.storage.documentRepositoryId,
    p_path: path,
    p_id: id,
    p_parts: parts,
  });
  if (saved.error) throw new Error("FILE_VERSION_SAVE_FAILED");
  return { id, parts };
}

export async function publishChange(
  session: StorageSession,
  path: string,
  change: { trash?: string; restore?: string; moveFrom?: string } = {},
) {
  if (session.storage.type !== "documentRepository") return;
  const writer = session.history;
  if (!writer) throw new Error("HISTORY_WRITER_REQUIRED");
  const user =
    writer.userId ??
    (await getCurrentUser({ supabaseAuth: writer.supabase.auth })).id;
  const { error } = await writer
    .createServiceClient()
    .rpc("publish_repository_change", {
      p_repository: session.storage.documentRepositoryId,
      p_path: validateStoragePath(path),
      p_user: user,
      p_agent: writer.agentId,
      p_trash: change.trash,
      p_restore: change.restore,
      p_move_from: change.moveFrom,
    });
  if (error) throw new Error("FILE_HISTORY_SAVE_FAILED");
}

/** Call only under the deletion lease, after verifying the original still exists. */
export async function cancelTrash(session: StorageSession, id: string) {
  if (!session.history) throw new Error("HISTORY_WRITER_REQUIRED");
  const { error } = await session.history
    .createServiceClient()
    .rpc("cancel_repository_trash", { p_id: id });
  if (error) throw new Error("FILE_HISTORY_SAVE_FAILED");
}
