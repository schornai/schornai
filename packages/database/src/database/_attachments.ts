import type { DatabaseAttachment, DatabaseOptions } from "./_types.ts";
import { z } from "zod";

export const bucket = "database_attachments";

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

/** A staged file is private to the uploader. A committed file may only be
 * retained in its own row. PostgreSQL rejects changed metadata and expired files. */
export async function verifyAttachment(
  file: DatabaseAttachment,
  databaseId: string,
  tableId: string,
  columnId: string,
  rowId: string,
  options: DatabaseOptions,
) {
  checkAttachmentPath(file.path, databaseId, tableId, columnId);
  const { data, error } = await options.supabaseServiceRole
    .from("database_attachments")
    .select("row_id,user_id")
    .eq("path", file.path)
    .maybeSingle();
  if (
    error ||
    !data ||
    (data.row_id ? data.row_id !== rowId : data.user_id !== options.userId)
  )
    throw new Error("DATABASE_ATTACHMENT_INVALID");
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
