import { validateCells } from "./_validation.ts";
import { attachmentSchema, databaseColumnTargetSchema } from "./_schema.ts";
import { stageDatabaseAttachment } from "./stageDatabaseAttachment.ts";
import type { DatabaseOptions } from "./_types.ts";
import { getDatabaseColumns } from "./getDatabaseColumns.ts";
import { requireDatabaseAccess } from "./requireDatabaseAccess.ts";

/** Register the draft first. Interrupted uploads are invisible and the
 * scheduled cleanup can recover abandoned drafts even after a worker crash. */
export async function uploadDatabaseAttachment(
  input: { databaseId: string; tableId: string; columnId: string; file: File },
  options: DatabaseOptions,
) {
  const { databaseId, tableId, columnId } =
    databaseColumnTargetSchema.parse(input);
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
  return stageDatabaseAttachment(attachment, file, options);
}
