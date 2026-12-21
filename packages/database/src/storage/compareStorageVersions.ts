import {
  fileNeedsProcessing,
  isTextFile,
} from "@schornio/aibox-package-utils/getFileTypeLabel";
import type { SupabaseClient, SupabaseStorageAPI } from "../_shared/_types.ts";
import type { UserClaims } from "../auth/_types.ts";
import type { Storage, StorageVersionComparison } from "./_types.ts";
import { archiveBucket } from "./_utils/repositoryHistory.ts";
import { readDocumentSidecar } from "./_utils/readDocumentSidecar.ts";
import { StorageSession } from "./_utils/StorageSession.ts";
import {
  MARKDOWN_FILE_EXTENSION,
  TRANSCRIPT_FILE_EXTENSION,
} from "./_utils/toStorageObjectArray.ts";
import { getFileTextBackup } from "./getFileTextBackup.ts";
import { requireStorageAccess } from "./requireStorageAccess.ts";
import { transcriptionToText } from "./transcriptionToText.ts";
import { validateStoragePath } from "./validatePath.ts";

const maxBytes = 1024 * 1024;

// Metadata allows early rejection. Bound the stream too in case an object was
// replaced after the metadata lookup or its size was not reported.
async function downloadText(
  bucket: SupabaseStorageAPI,
  key: string,
  signal: AbortSignal,
) {
  const info = await bucket.info(key);
  if (!info.data || info.error) return "unavailable" as const;
  if ((info.data.size ?? 0) > maxBytes) return "tooLarge" as const;
  const type = info.data.contentType ?? "";
  if (
    /^(?:audio\/|video\/|image\/(?!svg\+xml)|application\/(?:pdf|zip))/i.test(
      type,
    )
  )
    return "unavailable" as const;
  const { data, error } = await bucket
    .download(key, undefined, { signal })
    .asStream();
  if (!data || error) return "unavailable" as const;
  const reader = data.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return new Blob(chunks, { type });
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return "tooLarge" as const;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}

/** Server only. Resolve public entry IDs under the authorized repository and
 * path. Private object IDs, signed URLs and raw binary files never leave here. */
export async function compareStorageVersions(
  storage: Storage,
  {
    path,
    fromId,
    toId,
    currentCreatedAtISO,
    supabase,
    createServiceClient,
    authenticatedClaims,
  }: {
    path: string;
    fromId: string;
    toId: string;
    currentCreatedAtISO?: string;
    supabase: SupabaseClient;
    createServiceClient: () => SupabaseClient;
    authenticatedClaims?: UserClaims;
  },
): Promise<StorageVersionComparison> {
  if (storage.type !== "documentRepository")
    throw new Error("REPOSITORY_REQUIRED");
  await requireStorageAccess(storage, "write", {
    supabase,
    authenticatedClaims,
  });
  const file = validateStoragePath(path);
  if (fromId === toId) return { kind: "stale" };
  const processing = isTextFile(file) ? "source" : fileNeedsProcessing(file);
  if (!processing) return { kind: "unavailable" };
  const suffix =
    processing === "source"
      ? ""
      : processing === "text"
        ? MARKDOWN_FILE_EXTENSION
        : TRANSCRIPT_FILE_EXTENSION;
  const service = createServiceClient();
  // Resolve the pair and any pending writes in the same database snapshot.
  // Read once before and once after Storage so a replacement cannot silently
  // change which text belongs to the selected versions.
  const selection = async () => {
    const query = service
      .from("repository_file_versions")
      .select(
        "id,entry_id,created_at,size,parts,pending_source,pending_import_id",
      )
      .eq("repository_id", storage.documentRepositoryId)
      .eq("path", file)
      .is("trash_id", null)
      .is("trashed_at", null);
    // Only the live file can be affected by a concurrent write to another row.
    if (currentCreatedAtISO === undefined) query.in("entry_id", [fromId, toId]);
    const { data, error } = await query;
    if (error || !data) return "unavailable" as const;
    const from = data.find((row) => row.entry_id === fromId);
    const to = data.find((row) => row.entry_id === toId);
    if (!from || !to || (from.parts === null && to.parts === null))
      return "stale" as const;
    const current = [from, to].find((row) => row.parts === null);
    // The current entry_id survives edits. Keep PostgreSQL's timestamp precision.
    if (
      current?.created_at !== currentCreatedAtISO ||
      data.some(
        (row) => row.pending_source !== null || row.pending_import_id !== null,
      )
    )
      return "stale" as const;
    // Cleanup after an interrupted write can expose a crash snapshot that
    // shares the original timestamp, without publishing a new live author/time.
    if (
      current &&
      data.some(
        (row) => row.parts !== null && row.created_at === current.created_at,
      )
    )
      return "unavailable" as const;
    return [from, to] as const;
  };
  const pair = await selection().catch(() => "unavailable" as const);
  if (typeof pair === "string") return { kind: pair };
  if (pair.some((row) => row.parts && !row.parts.includes(suffix)))
    return { kind: "unavailable" };
  if (!suffix && pair.some((row) => row.size > maxBytes))
    return { kind: "tooLarge" };

  const signal = AbortSignal.timeout(30000);
  const read = async (entry: (typeof pair)[number]) => {
    if (entry.parts !== null)
      return downloadText(
        service.storage.from(archiveBucket),
        entry.id + "/file" + suffix,
        signal,
      );
    const session = new StorageSession({
      storage,
      supabaseStorage: supabase.storage,
      abortSignal: signal,
    });
    const key = session.getStoragePath(file + suffix).storagePath;
    const backup = await getFileTextBackup(key, {
      storage: session.supabaseStorage,
      signal,
    });
    if (backup) return backup.blob ?? ("unavailable" as const);
    return downloadText(session.supabaseStorage, key, signal);
  };

  const text = async (blob: Blob) => {
    if (processing === "source") {
      // Some legitimate source uploads lack a MIME type. Validate the bytes
      // instead of trusting an extension or silently replacing malformed UTF-8.
      const source = new TextDecoder("utf-8", { fatal: true }).decode(
        await blob.arrayBuffer(),
      );
      return source.includes("\0") ? undefined : source;
    }
    const content = await readDocumentSidecar(blob, processing);
    return content?.type === "transcript"
      ? transcriptionToText(content)
      : content?.current;
  };
  try {
    const [left, right] = await Promise.all([read(pair[0]), read(pair[1])]);
    if (typeof left === "string") return { kind: left };
    if (typeof right === "string") return { kind: right };
    if (left.size > maxBytes || right.size > maxBytes)
      return { kind: "tooLarge" };
    const [before, after] = await Promise.all([text(left), text(right)]);
    if (before === undefined || after === undefined)
      return { kind: "unavailable" };
    if (
      processing === "source" &&
      (left.size !== pair[0].size || right.size !== pair[1].size)
    )
      return { kind: "stale" };
    // Replacement characters in malformed input can expand when encoded as UTF-8.
    if (
      Buffer.byteLength(before) > maxBytes ||
      Buffer.byteLength(after) > maxBytes
    )
      return { kind: "tooLarge" };

    const confirmed = await selection();
    if (typeof confirmed === "string") return { kind: confirmed };
    if (
      pair.some((entry, i) => {
        const other = confirmed[i]!;
        return (
          entry.id !== other.id ||
          entry.created_at !== other.created_at ||
          entry.size !== other.size ||
          entry.parts?.join() !== other.parts?.join()
        );
      })
    )
      return { kind: "stale" };
    return {
      kind: processing === "text" ? "markdown" : processing,
      before,
      after,
    };
  } catch {
    return { kind: "unavailable" };
  }
}
