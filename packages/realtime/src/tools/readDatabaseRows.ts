import type {
  CellValue,
  DatabaseReader,
  DatabaseRow,
} from "@schornio/aibox-database/database/_types";
import { databaseAppPath } from "@schornio/aibox-package-utils/appPaths";
import { databaseTableSchema } from "@schornio/aibox-database/database/_schema";
import { getDatabase } from "@schornio/aibox-database/database/getDatabase";
import { getDatabaseRowPage } from "@schornio/aibox-database/database/getDatabaseRowPage";
import { z } from "zod";

export const tableLinkHint =
  "Use the returned root-relative appUrl unchanged for table links. Never append a row ID.";

export const readDatabaseRowsSchema = databaseTableSchema.extend({
  limit: z.int().min(1).max(100).optional(),
  offset: z.int().nonnegative().optional(),
  rowId: z.uuid().optional(),
  search: z.string().trim().min(1).max(500).optional(),
});

function matches(value: CellValue, needle: string) {
  if (Array.isArray(value))
    return value.some((entry) =>
      (typeof entry === "string" ? entry : entry.name)
        .toLowerCase()
        .includes(needle),
    );
  return value !== null && String(value).toLowerCase().includes(needle);
}

/** Both tool surfaces return a page from just the requested table. Neither
 * needs editor identities, avatar URLs or lock details from the live grid. */
export async function readDatabaseRows(
  {
    databaseId,
    tableId,
    rowId,
    search,
    offset = 0,
    limit = 25,
  }: z.infer<typeof readDatabaseRowsSchema>,
  options: DatabaseReader,
) {
  const database = await getDatabase(databaseId, options, {
    schemaOnly: true,
    tableIds: [tableId],
  });
  const table = database.tables.find((candidate) => candidate.id === tableId);
  if (!table) throw new Error("TABLE_UNAVAILABLE");
  const needle = search?.toLowerCase();
  const rows: DatabaseRow[] = [];
  let nextOffset: number | undefined;
  // The cursor is an offset in the original order, also for text searches.
  // Stop as soon as we know there is one more matching row.
  const pageSize = needle ? 100 : limit + 1;
  for (let cursor = offset; ; cursor += pageSize) {
    const page = await getDatabaseRowPage(
      tableId,
      { limit: pageSize, offset: cursor, rowId },
      options,
    );
    for (const [index, row] of page.entries()) {
      if (
        needle &&
        !Object.values(row.values).some((value) => matches(value, needle))
      )
        continue;
      if (rows.length === limit) {
        nextOffset = cursor + index;
        break;
      }
      rows.push(row);
    }
    if (nextOffset !== undefined || page.length < pageSize) break;
  }
  return {
    appUrl: databaseAppPath(databaseId, tableId),
    columns: table.columns,
    databaseId,
    nextOffset,
    rows: rows.map(({ id, values, lock }) => ({
      locked: !!lock,
      rowId: id,
      values,
    })),
    tableId,
  };
}
