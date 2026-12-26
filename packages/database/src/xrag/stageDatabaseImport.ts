import {
  type databaseManifest,
  kanbanColumnOrders,
  parseTables,
  policyLinks,
  tableIdentity,
  validateSnapshot,
} from "./_databaseSnapshot.ts";
import type { ImportDocumentFile } from "./readPreparedResource.ts";
import { PREPARED_BUCKET } from "./preparedUpload.ts";
import type { XRAGOptions } from "./authentication.ts";
import { importedDatabaseId } from "xrag/identity";
import { readFile } from "node:fs/promises";
import { saveDatabaseSchema } from "../database/_schema.ts";
import { stageDatabaseAttachment } from "../database/stageDatabaseAttachment.ts";
import { z } from "zod";

const destination = saveDatabaseSchema
  .pick({ color: true, icon: true })
  .extend({ tables: z.array(tableIdentity) });

/** Prepared singletons have private Storage sources, collection children have
 * local paths. Never use an archive member name as a destination path. */
async function bytes(file: ImportDocumentFile, options: XRAGOptions) {
  options.signal?.throwIfAborted();
  if (file.localPath)
    return readFile(file.localPath, { signal: options.signal });
  if (file.source?.bucket === PREPARED_BUCKET) {
    const { data, error } = await options.supabaseServiceRole.storage
      .from(PREPARED_BUCKET)
      .download(file.source.path);
    if (!error && data && data.size === file.size)
      return Buffer.from(await data.arrayBuffer());
  }
  throw new Error("XRAG_FILE_IMPORT_FAILED");
}

/** After authorization and revision confirmation, prepare a full snapshot
 * under the import lease. Only the atomic metadata commit can bind drafts. */
export async function stageDatabaseImport(
  entry: { localId: string; config: unknown },
  {
    payload,
    attachments: manifest,
  }: ReturnType<typeof databaseManifest<ImportDocumentFile>>,
  options: XRAGOptions & { importId: string },
) {
  const config = destination.parse(entry.config);
  const tables = parseTables(
    JSON.parse((await bytes(payload, options)).toString("utf8")),
  );
  const attachments = validateSnapshot(tables);
  if (
    tables.length !== config.tables.length ||
    manifest.size !== attachments.length
  )
    throw new Error("XRAG_INVALID_RESOURCE_PAYLOAD");
  const ids = new Map<string, string>();
  const rowIds = new Map<string, Map<string, string>>();
  for (const [index, table] of tables.entries()) {
    const planned = config.tables[index]!;
    if (planned.originId !== table.originId)
      throw new Error("XRAG_INVALID_RESOURCE_PAYLOAD");
    ids.set(table.id, planned.id);
    rowIds.set(
      table.id,
      new Map(
        table.rows.map((row) => [
          row.id,
          importedDatabaseId(planned.id, "row", row.originId),
        ]),
      ),
    );
  }
  for (const { file, tableId, columnId } of attachments) {
    const source = manifest.get(file.path);
    if (
      !source ||
      source.size !== file.size ||
      file.type !== file.type.toLowerCase() ||
      !/^[\x20-\x7e]+$/.test(file.type)
    )
      throw new Error("DATABASE_ATTACHMENT_INVALID");
    file.path = [
      entry.localId,
      ids.get(tableId),
      columnId,
      crypto.randomUUID(),
    ].join("/");
    const content = await bytes(source, options);
    await stageDatabaseAttachment(
      file,
      new File([content], file.name, { type: file.type }),
      {
        importId: options.importId,
        supabaseServiceRole: options.supabaseServiceRole,
        userId: null,
      },
    );
  }
  for (const table of tables) {
    for (const { group, order } of kanbanColumnOrders(table)) {
      if (group.type !== "link") continue;
      const targets = rowIds.get(group.targetTableId!)!;
      for (const [index, id] of order.entries())
        if (id !== null) order[index] = targets.get(id)!;
    }
    for (const column of table.columns) {
      if (column.type !== "link") continue;
      const targets = rowIds.get(column.targetTableId!)!;
      for (const { filter, value } of policyLinks(table, column.id))
        filter.value = targets.get(value)!;
      for (const row of table.rows) {
        const value = row.values[column.id];
        if (typeof value === "string")
          row.values[column.id] = targets.get(value)!;
      }
      column.targetTableId = ids.get(column.targetTableId!)!;
    }
    const rows = rowIds.get(table.id)!;
    // View IDs stay local to the table. Row IDs change with the destination.
    for (const order of Object.values(table.kanbanOrders ?? {}))
      for (const [index, id] of order.entries()) order[index] = rows.get(id)!;
    for (const row of table.rows) row.id = rows.get(row.id)!;
    table.id = ids.get(table.id)!;
  }
  return { ...config, tables };
}
