import type { ResourceFile } from "xrag/resourceArchive";
import { saveDatabaseSchema } from "../database/_schema.ts";
import { checkAttachmentPath } from "../database/_attachments.ts";
import { downloadDatabaseAttachment } from "../database/downloadDatabaseAttachment.ts";
import {
  getXRAGClaims,
  getXRAGUserId,
  type XRAGOptions,
} from "./authentication.ts";
import { getResourceIdentity } from "./getResourceIdentity.ts";
import { serializeResource } from "./resource.ts";
import {
  maxTableBytes,
  serializeTables,
  snapshotTables,
  tableFile,
  validateSnapshot,
} from "./_databaseSnapshot.ts";

const snapshotSchema = saveDatabaseSchema.extend({ tables: snapshotTables });

/** Caller has authorized the saved workspace. Read all rows in a single RLS
 * snapshot. Fetch only referenced, still readable attachments, one at a time. */
export async function getDatabaseExport(
  databaseId: string,
  workspaceId: string,
  options: XRAGOptions,
) {
  const { data, error } = await options.supabase.rpc("xrag_database_snapshot", {
    p_id: databaseId,
  });
  if (error?.message === "XRAG_ARCHIVE_LIMIT")
    throw new Error("XRAG_ARCHIVE_LIMIT");
  if (error || !data) throw new Error("XRAG_RESOURCE_UNAVAILABLE");
  const snapshot = snapshotSchema.parse(data);
  if (snapshot.workspaceId !== workspaceId)
    throw new Error("XRAG_WORKSPACE_MISMATCH");
  const attachments = validateSnapshot(snapshot.tables).map(
    ({ tableId, columnId, file }) => {
      const path = file.path;
      checkAttachmentPath(path, databaseId, tableId, columnId);
      file.path = "attachments/" + path.split("/").at(-1);
      return { tableId, path, file };
    },
  );
  const bytes = serializeTables(snapshot.tables);
  if (bytes.length > maxTableBytes) throw new Error("XRAG_ARCHIVE_LIMIT");
  const origin = await getResourceIdentity(
    "database",
    databaseId,
    workspaceId,
    { supabase: options.supabaseServiceRole, name: snapshot.name },
  );
  const resource = serializeResource(
    "database",
    { ...snapshot, tableIds: snapshot.tables.map((t) => t.originId) },
    origin,
    [],
  );
  async function* files(): AsyncGenerator<ResourceFile> {
    yield {
      path: tableFile,
      size: bytes.length,
      contentType: "application/json",
      content: (async function* () {
        yield bytes;
      })(),
    };
    if (!attachments.length) return;
    const context = {
      ...options,
      claims: await getXRAGClaims(options),
      userId: await getXRAGUserId(options),
    };
    for (const { tableId, path, file } of attachments) {
      options.signal?.throwIfAborted();
      const blob = await downloadDatabaseAttachment(
        { databaseId, tableId, path },
        context,
      );
      if (blob.size !== file.size) throw new Error("XRAG_SOURCE_CHANGED");
      yield {
        path: file.path,
        size: file.size,
        contentType: "application/octet-stream",
        content: blob.stream(),
      };
    }
  }
  return { resource, workspaceId, files: files(), tableBytes: bytes.length };
}
