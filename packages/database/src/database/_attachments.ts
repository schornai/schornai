import type { DatabaseAttachment, DatabaseOptions } from "./_types.ts";
import {
  addRowSchema,
  attachmentSchema,
  databaseTableSchema,
} from "./_schema.ts";
import { createRowReader } from "./rowAccess.ts";
import { getDatabaseRowAccess } from "./getDatabaseRowAccess.ts";
import { isDeepStrictEqual } from "node:util";
import { mapTableDefinition } from "./_mappers.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";
import { z } from "zod";

export const bucket = "database_attachments";
export type AttachmentTarget = z.infer<typeof databaseTableSchema> & {
  path: string;
};
type AttachmentAccess = DatabaseOptions & {
  workspaceAdmin: boolean;
  workspaceId: string;
};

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
    .from("visible_database_rows")
    .select(
      "id,owner_id,values,database_tables:visible_database_tables!inner(database_id,columns,own_rows_only,editors_read_only,row_access,access_modes)",
    )
    .eq("table_id", tableId)
    .eq("database_tables.database_id", databaseId)
    .contains("values", { [columnId]: [{ path }] })
    .maybeSingle();
  if (error || !data?.id || !data.database_tables) return;
  // Current roles may already be narrower than the session used by RLS.
  if (!options.workspaceAdmin) {
    if (data.database_tables.row_access != null) {
      const table = mapTableDefinition(data.database_tables);
      const { readRule } = getDatabaseRowAccess(
        options.workspaceId,
        options.claims,
        table,
      );
      if (!readRule) return;
      const visible = createRowReader(table.columns, readRule, options.userId);
      if (
        !visible({
          id: data.id,
          owner: data.owner_id
            ? { name: "", userId: data.owner_id }
            : undefined,
          values: addRowSchema.shape.values.parse(data.values),
        })
      )
        return;
    } else if (
      data.database_tables.own_rows_only &&
      data.owner_id !== options.userId
    )
      return;
  }
  const cells = z
    .object({
      [columnId]: z.array(attachmentSchema.strict()).max(10),
    })
    .safeParse(data.values);
  const file = cells.data?.[columnId]?.find((item) => item.path === path);
  return file ? { file, id: data.id } : undefined;
}

/** Recheck the live cell through RLS for every full or partial read. An
 * attachment path alone never grants access to the private bucket. */
export async function requireLiveAttachment(
  input: AttachmentTarget,
  options: DatabaseOptions,
) {
  const { databaseId, tableId } = databaseTableSchema.parse(input);
  const columnId = checkAttachmentPath(input.path, databaseId, tableId);
  const { workspaceAdmin, organization_id } = await requireDatabaseAccess(
    databaseId,
    "user",
    options,
  );
  const row = await liveAttachmentRow(input, columnId, {
    ...options,
    workspaceAdmin,
    workspaceId: organization_id,
  });
  if (!row) throw new Error("DATABASE_ATTACHMENT_DOWNLOAD_FAILED");
  // A detached file can still exist in Storage for undo. A live binding
  // must match both the RLS-visible cell and the immutable upload metadata.
  const { data, error } = await options.supabaseServiceRole
    .from("database_attachments")
    .select("metadata")
    .eq("path", input.path)
    .eq("row_id", row.id)
    .eq("history_table_id", tableId)
    .maybeSingle();
  if (error || !isDeepStrictEqual(data?.metadata, row.file))
    throw new Error("DATABASE_ATTACHMENT_DOWNLOAD_FAILED");
  return row.file;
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
  if (bound?.id !== rowId || !isDeepStrictEqual(bound.file, file))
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
