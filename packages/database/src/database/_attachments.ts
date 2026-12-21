import type { DatabaseAttachment, DatabaseOptions } from "./_types.ts";
import { databaseTableSchema } from "./_schema.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import { z } from "zod";

export const bucket = "database_attachments";
export type AttachmentTarget = z.infer<typeof databaseTableSchema> & {
  path: string;
};
type AttachmentAccess = DatabaseOptions & { workspaceAdmin: boolean };

export function checkAttachmentPath(
  path: string,
  databaseId: string,
  tableId: string,
  columnId?: string,
) {
  const [db, table, column, file, ...extra] = path.split("/");
  if (
    db !== databaseId ||
    table !== tableId ||
    (columnId !== undefined && column !== columnId) ||
    !z.uuid().safeParse(column).success ||
    !z.uuid().safeParse(file).success ||
    extra.length
  )
    throw new Error("DATABASE_ATTACHMENT_INVALID");
  return column!;
}

async function liveAttachmentRow(
  { databaseId, tableId, path }: AttachmentTarget,
  columnId: string,
  options: AttachmentAccess,
) {
  const { data, error } = await options.supabase
    .from("database_rows")
    .select("id,owner_id,database_tables!inner(database_id,own_rows_only)")
    .eq("table_id", tableId)
    .eq("database_tables.database_id", databaseId)
    .contains("values", { [columnId]: [{ path }] })
    .maybeSingle();
  if (error || !data) return;
  // Current roles may already be narrower than the session used by RLS.
  if (
    data.database_tables.own_rows_only &&
    !options.workspaceAdmin &&
    data.owner_id !== options.userId
  )
    return;
  return data.id;
}

/** Recheck the live cell through RLS for every full or partial read. An
 * attachment path alone never grants access to the private bucket. */
export async function requireLiveAttachment(
  input: AttachmentTarget,
  options: DatabaseOptions,
) {
  const { databaseId, tableId } = databaseTableSchema.parse(input);
  const columnId = checkAttachmentPath(input.path, databaseId, tableId);
  const { workspaceAdmin } = await requireDatabaseAccess(
    databaseId,
    "user",
    options,
  );
  const id = await liveAttachmentRow(input, columnId, {
    ...options,
    workspaceAdmin,
  });
  if (!id) throw new Error("DATABASE_ATTACHMENT_DOWNLOAD_FAILED");
  return id;
}

/** A staged file is private to the uploader. A committed file may only be
 * retained in its own row. PostgreSQL rejects changed metadata and expired files. */
export async function verifyAttachment(
  file: DatabaseAttachment,
  databaseId: string,
  tableId: string,
  columnId: string,
  rowId: string,
  options: AttachmentAccess,
) {
  checkAttachmentPath(file.path, databaseId, tableId, columnId);
  const { data, error } = await options.supabaseServiceRole
    .from("database_attachments")
    .select("path")
    .eq("path", file.path)
    .eq("user_id", options.userId)
    .is("row_id", null)
    .is("history_table_id", null)
    .maybeSingle();
  if (error) throw new Error("DATABASE_ATTACHMENT_INVALID");
  if (data) return;
  const bound = await liveAttachmentRow(
    { databaseId, path: file.path, tableId },
    columnId,
    options,
  );
  if (bound !== rowId) throw new Error("DATABASE_ATTACHMENT_INVALID");
}

export async function isImage(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const head = String.fromCharCode(...bytes);
  switch (file.type) {
    case "image/png":
      return head.startsWith("\x89PNG\r\n\x1a\n");
    case "image/jpeg":
      return head.startsWith("\xff\xd8\xff");
    case "image/gif":
      return head.startsWith("GIF87a") || head.startsWith("GIF89a");
    case "image/webp":
      return head.startsWith("RIFF") && head.slice(8) === "WEBP";
    case "image/avif":
      return ["ftypavif", "ftypavis"].includes(head.slice(4));
    default:
      return false;
  }
}
