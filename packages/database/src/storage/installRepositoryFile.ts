import type { StorageRealtimeSession } from "./_types.ts";
import type { SupabaseStorageAPI } from "../_shared/_types.ts";
import {
  archiveBucket,
  captureVersion,
  fileParts,
  publishChange,
} from "./_utils/repositoryHistory.ts";
import { removeFileIndex } from "./fileIndex.ts";
import { inspect } from "./inspect.ts";
import { validateStoragePath } from "./validatePath.ts";
import { TEXT_WRITE_FILE_EXTENSION } from "./_utils/toStorageObjectArray.ts";
import { recoverFileText } from "./recoverFileText.ts";

type Source = { bucket: SupabaseStorageAPI; key: string; parts: string[] };

// Stream replacements so the old original remains readable until Storage
// commits the upload. A version can contain both an original and edited text.
async function install(
  source: Source,
  path: string,
  session: StorageRealtimeSession,
  overwrite: boolean,
  written: string[] = [],
) {
  const { storagePath } = session.getStoragePath(path);
  for (const part of source.parts) {
    session.abortSignal.throwIfAborted();
    const key = source.key + part;
    const info = await source.bucket.info(key);
    if (info.error || !info.data)
      throw new Error("HISTORY_CONTENT_UNAVAILABLE");
    const body = await source.bucket
      .download(key, undefined, { signal: session.abortSignal })
      .asStream();
    if (body.error || !body.data)
      throw new Error("HISTORY_CONTENT_UNAVAILABLE");
    const size = info.data.size;
    const result = await session.supabaseStorage.upload(
      storagePath + part,
      body.data,
      {
        contentType: info.data.contentType ?? "application/octet-stream",
        upsert: overwrite,
        duplex: "half",
        headers:
          size === undefined ? undefined : { "Content-Length": String(size) },
      },
    );
    if (result.error) throw new Error("FILE_INSTALL_FAILED");
    written.push(storagePath + part);
  }
  const obsolete = fileParts.filter((part) => !source.parts.includes(part));
  if (overwrite && obsolete.length) {
    const { error } = await session.supabaseStorage.remove(
      obsolete.map((part) => storagePath + part),
    );
    if (error) throw new Error("STALE_FILE_CONTENT");
  }
}

/** Server-only. The caller has authorized write access and holds this path's
 * file lease. Staged uploads are read under the uploader's RLS policy. */
export async function installRepositoryFile(
  session: StorageRealtimeSession,
  input: { path: string } & ({ versionId: string } | { uploadId: string }),
) {
  const path = validateStoragePath(input.path);
  const { storage, history } = session;
  if (storage.type !== "documentRepository" || !history)
    throw new Error("REPOSITORY_REQUIRED");
  const service = history.createServiceClient();
  const archive = service.storage.from(archiveBucket);
  let source: Source;
  let restore: string | undefined;
  if ("versionId" in input) {
    const { data, error } = await service
      .from("repository_file_versions")
      .select("id,parts,trash_id,trashed_at")
      .is("pending_source", null)
      .is("pending_import_id", null)
      .eq("repository_id", storage.documentRepositoryId)
      .eq("path", path)
      .eq("entry_id", input.versionId)
      .maybeSingle();
    if (
      error ||
      !data?.parts ||
      (data.trash_id &&
        (data.id !== data.trash_id ||
          !data.trashed_at ||
          Date.parse(data.trashed_at) <= Date.now() - 30 * 86400000))
    )
      throw new Error("VERSION_NOT_FOUND");
    source = { bucket: archive, key: data.id + "/file", parts: data.parts };
    restore = data.trash_id ?? undefined;
  } else {
    const key = session.getStoragePath(input.uploadId + "/" + path).storagePath;
    source = {
      bucket: history.supabase.storage.from("repository-uploads"),
      key,
      parts: [""],
    };
    const staged = await source.bucket.info(key);
    if (staged.error || !staged.data) throw new Error("UPLOAD_NOT_FOUND");
  }
  const current = await inspect(path, session);
  if (
    current?.folder ||
    (restore && current) ||
    (!restore && "versionId" in input && !current)
  )
    return;
  const segments = path.split("/");
  for (let end = 1; end < segments.length; end++) {
    if ((await inspect(segments.slice(0, end).join("/"), session))?.file)
      return;
  }
  if (!current) {
    for (const suffix of [...fileParts.slice(1), TEXT_WRITE_FILE_EXTENSION]) {
      if (await inspect(path + suffix, session, { showAll: true })) return;
    }
  } else await recoverFileText(path, session);
  const backup = current ? await captureVersion(session, path) : undefined;
  if (current && !backup) throw new Error("FILE_VERSION_SAVE_FAILED");
  if (current) await removeFileIndex(path, session, history.supabase);
  const written: string[] = [];
  try {
    await install(source, path, session, !!current, written);
  } catch (error) {
    // A previous snapshot stays independently recoverable if rollback fails.
    if (backup) {
      await install(
        { bucket: archive, key: backup.id + "/file", parts: backup.parts },
        path,
        session,
        true,
      );
    } else if (written.length) {
      // Remove only parts this attempt created. Never remove a colliding
      // destination or discard a file after a lost metadata commit response.
      await session.supabaseStorage.remove(written);
    }
    throw error;
  }
  await publishChange(session, path, { restore });
  const file = await inspect(path, session);
  if (!file?.file) throw new Error("FILE_INSTALL_FAILED");
  session.logAction({ state: "created", target: file });
  return file;
}
