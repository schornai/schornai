import { attachmentImageTypes, validateCells } from "./_validation.ts";
import { attachmentSchema, deleteColumnSchema } from "./_schema.ts";
import { bucket, isImage } from "./_attachments.ts";
import type { DatabaseOptions } from "./_types.ts";
import { getDatabaseColumns } from "./getDatabaseColumns.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";

/** Register the draft first. Interrupted uploads are invisible and the
 * scheduled cleanup can recover abandoned drafts even after a worker crash. */
export async function uploadDatabaseAttachment(
  input: { databaseId: string; tableId: string; columnId: string; file: File },
  options: DatabaseOptions,
) {
  const { databaseId, tableId, columnId } = deleteColumnSchema.parse(input);
  const { file } = input;
  const attachment = attachmentSchema.parse({
    name: file.name,
    path: [databaseId, tableId, columnId, crypto.randomUUID()].join("/"),
    size: file.size,
    type: file.type || "application/octet-stream",
  });
  await requireDatabaseAccess(databaseId, "editor", options);
  const columns = await getDatabaseColumns(input, options);
  validateCells(columns, { [columnId]: [attachment] });
  if (attachmentImageTypes.has(attachment.type) && !(await isImage(file)))
    throw new Error("DATABASE_ATTACHMENT_INVALID");
  const { supabaseServiceRole } = options;
  const draft = await supabaseServiceRole.from("database_attachments").insert({
    metadata: attachment,
    path: attachment.path,
    user_id: options.userId,
  });
  if (draft.error) throw new Error("DATABASE_ATTACHMENT_UPLOAD_FAILED");
  const { error } = await supabaseServiceRole.storage
    .from(bucket)
    .upload(attachment.path, file, {
      contentType: attachment.type,
      upsert: false,
    });
  if (error) throw new Error("DATABASE_ATTACHMENT_UPLOAD_FAILED");
  return attachment;
}
