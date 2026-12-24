import {
  accessForTable,
  rowAccessSchema,
  validateRowAccess,
} from "../database/rowAccess.ts";
import {
  addRowSchema,
  addTableSchema,
  attachmentSchema,
  databaseColumnSchema,
} from "../database/_schema.ts";
import {
  validateCells,
  validateColumn,
  validateColumnSet,
} from "../database/_validation.ts";
import type { DatabaseAttachment } from "../database/_types.ts";
import { z } from "zod";

// Tables travel as a separate payload. Bound the JSON needed for the atomic
// SQL write independently of streamed file bytes and the small XRAG header.
export const maxTableBytes = 64 * 1024 ** 2;
export const tableFile = "tables.json";
const attachmentPath = z.templateLiteral(["attachments/", z.uuid()]);

/** Every database in one package shares a single JSON import transaction. */
export function createTableBudget() {
  let remaining = maxTableBytes;
  return (bytes: number) => {
    remaining -= bytes;
    if (remaining < 0) throw new Error("XRAG_COLLECTION_LIMIT");
  };
}

/** Check the inventory before preparing an upload and again when consuming
 * it. Never read a file into memory based solely on a name in tables.json. */
export function databaseManifest<T extends { path: string; size: number }>(
  files: T[],
) {
  const manifest = new Map(files.map((file) => [file.path, file]));
  const payload = manifest.get(tableFile);
  if (
    !payload ||
    payload.size < 2 ||
    payload.size > maxTableBytes ||
    manifest.size !== files.length
  )
    throw new Error("XRAG_INVALID_RESOURCE_PAYLOAD");
  manifest.delete(tableFile);
  for (const file of manifest.values())
    if (
      !attachmentPath.safeParse(file.path).success ||
      !attachmentSchema.shape.size.safeParse(file.size).success
    )
      throw new Error("XRAG_INVALID_RESOURCE_PAYLOAD");
  return { payload, attachments: manifest };
}

const uuid = z.uuid().lowercase();
export const tableIdentity = z.object({ id: uuid, originId: uuid });
const snapshotTable = tableIdentity.extend({
  columns: z.array(databaseColumnSchema),
  editorsReadOnly: z.boolean(),
  name: addTableSchema.shape.name,
  ownRowsOnly: z.boolean(),
  rowAccess: z.never().optional(),
  // Only row and origin IDs are portable. Never transfer local account IDs,
  // owner names, or locks, even if an archive supplies them.
  rows: z.array(tableIdentity.extend({ values: addRowSchema.shape.values })),
});
const legacyTable = snapshotTable.extend({
  editorsReadOnly: snapshotTable.shape.editorsReadOnly.default(false),
  ownRowsOnly: snapshotTable.shape.ownRowsOnly.default(false),
});
const legacyTables = z.array(legacyTable);
export const snapshotTables = z.array(
  legacyTable.extend({ rowAccess: rowAccessSchema.optional() }),
);

type Tables = z.infer<typeof snapshotTables>;

// Older importers discard unknown properties. Require a format they reject
// whenever they cannot enforce one of the exported access settings.
const versionedTables = z.discriminatedUnion("version", [
  z.strictObject({
    tables: z.array(
      snapshotTable.extend({
        editorsReadOnly: z.literal(false).default(false),
      }),
    ),
    version: z.literal(2),
  }),
  z.strictObject({ tables: z.array(snapshotTable), version: z.literal(3) }),
  z.strictObject({
    tables: z.array(snapshotTable.extend({ rowAccess: rowAccessSchema })),
    version: z.literal(4),
  }),
]);

export function serializeTables(tables: Tables) {
  // Every v4 table must carry a complete policy. A missing policy must never
  // make an imported table silently fall back to unrestricted access.
  if (tables.some((table) => table.rowAccess))
    return Buffer.from(
      JSON.stringify({
        tables: tables.map((table) => ({
          ...table,
          rowAccess: accessForTable(table),
        })),
        version: 4,
      }),
    );
  if (tables.some((table) => table.editorsReadOnly))
    return Buffer.from(JSON.stringify({ tables, version: 3 }));
  if (tables.some((table) => table.ownRowsOnly))
    return Buffer.from(JSON.stringify({ tables, version: 2 }));
  return Buffer.from(JSON.stringify(tables));
}

export function parseTables(payload: unknown): Tables {
  return Array.isArray(payload)
    ? legacyTables.parse(payload)
    : versionedTables.parse(payload).tables;
}

/** Comparisons on links refer to target row IDs just like the cells do. */
export function* policyLinks(table: Tables[number], columnId: string) {
  if (!table.rowAccess) return;
  for (const rule of Object.values(table.rowAccess)) {
    if (rule.mode !== "filter") continue;
    for (const filter of rule.filters)
      if (filter.columnId === columnId && typeof filter.value === "string")
        yield { filter, value: filter.value };
  }
}

type Attachment = {
  tableId: string;
  columnId: string;
  file: DatabaseAttachment;
};

/** Validate the graph before remapping it. Forward, cyclic and self links are
 * legal, but a UUID from another table must never satisfy a link. */
export function validateSnapshot(tables: Tables) {
  const unique = (values: string[]) => {
    if (new Set(values).size !== values.length)
      throw new Error("XRAG_DUPLICATE_DATABASE_ITEM");
  };
  unique(tables.map((t) => t.id));
  unique(tables.map((t) => t.originId));
  unique(tables.map((t) => t.name));
  const rows = new Map(
    tables.map((t) => [t.id, new Set(t.rows.map((r) => r.id))]),
  );
  const files: Attachment[] = [];
  for (const table of tables) {
    unique(table.rows.map((row) => row.id));
    unique(table.rows.map((row) => row.originId));
    unique(table.columns.map((c) => c.id));
    validateColumnSet(table.columns);
    if (table.rowAccess) validateRowAccess(table.columns, table.rowAccess);
    for (const column of table.columns) {
      validateColumn(column);
      if (column.type !== "link") continue;
      const targets = rows.get(column.targetTableId!);
      if (!targets) throw new Error("DATABASE_INVALID_LINK");
      for (const { value } of policyLinks(table, column.id))
        if (!targets.has(value)) throw new Error("DATABASE_INVALID_LINK");
    }
    const columns = new Map(table.columns.map((c) => [c.id, c]));
    for (const row of table.rows) {
      validateCells(table.columns, row.values);
      for (const [columnId, value] of Object.entries(row.values)) {
        const column = columns.get(columnId)!;
        if (value === null) throw new Error("DATABASE_INVALID_CELL");
        if (
          column.type === "link" &&
          !rows.get(column.targetTableId!)!.has(value as string)
        )
          throw new Error("DATABASE_INVALID_LINK");
        if (column.type === "attachment")
          for (const file of value as DatabaseAttachment[])
            files.push({ file, tableId: table.id, columnId });
      }
    }
  }
  unique(files.map((f) => f.file.path));
  return files;
}
