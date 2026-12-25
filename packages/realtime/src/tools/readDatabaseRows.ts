import type {
  CellValue,
  DatabaseOptions,
  DatabaseReader,
  DatabaseRow,
} from "@schornio/aibox-database/database/_types";
import {
  createRowFilter,
  maxRowFilters,
  rowFiltersSchema,
} from "@schornio/aibox-database/database/rowFilters";
import {
  createRowReader,
  usesRowOwner,
} from "@schornio/aibox-database/database/rowAccess";
import { databaseAppPath } from "@schornio/aibox-package-utils/appPaths";
import { databaseTableSchema } from "@schornio/aibox-database/database/_schema";
import { getDatabase } from "@schornio/aibox-database/database/getDatabase";
import { getDatabaseRowAccess } from "@schornio/aibox-database/database/getDatabaseRowAccess";
import { getDatabaseRowPage } from "@schornio/aibox-database/database/getDatabaseRowPage";
import { z } from "zod";

export const tableLinkHint =
  "Use the returned root-relative appUrl unchanged for table links. Never append a row ID.";

export const readDatabaseRowsHint = `Values are keyed by column UUID. Combine rowId AND case-insensitive substring search AND filters (up to ${maxRowFilters} rules). Each rule takes columnId, operator and optional value. After the first rule, set join to "and" (default) or "or". AND precedes OR. Optional open and close count balanced parentheses before the rule (after join) and after it, up to ${maxRowFilters} levels deep. Empty cells match only isEmpty. Omit value for isEmpty/isNotEmpty. Use equals/notEquals for all types, contains/notContains for text or filenames, gt/gte/lt/lte for numbers, dates and times. Text ignores case. Use one exact option, link row UUID, filename, boolean for checkboxes, number for ratings, percentages (25 for 25%) or duration (seconds), YYYY-MM-DD or HH:mm[:ss]. Filter linked dates and times separately. Follow nextOffset with the same conditions. ${tableLinkHint}`;

export const readDatabaseRowsSchema = databaseTableSchema.extend({
  filters: z.optional(rowFiltersSchema),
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

/** Only the HTML SDK opts into owner information, from a trusted server
 * context. Tool input can never request identities, avatars or lock details. */
export async function readDatabaseRows(
  {
    databaseId,
    tableId,
    rowId,
    filters,
    search,
    offset = 0,
    limit = 25,
  }: z.infer<typeof readDatabaseRowsSchema>,
  options: DatabaseReader & {
    rowViewer?: Pick<DatabaseOptions, "claims" | "userId">;
  },
) {
  const database = await getDatabase(databaseId, options, {
    schemaOnly: true,
    tableIds: [tableId],
  });
  const table = database.tables.find((candidate) => candidate.id === tableId);
  if (!table) throw new Error("TABLE_UNAVAILABLE");
  const { ownRowsOnly = false, editorsReadOnly = false } = table;
  const viewer =
    ownRowsOnly || editorsReadOnly || table.rowAccess || table.accessModes
      ? options.rowViewer
      : undefined;
  const access = viewer
    ? getDatabaseRowAccess(database.workspaceId, viewer.claims, table)
    : undefined;
  const needle = search?.toLowerCase();
  // The SDK resolves fresh claims even if the RLS session predates a role change.
  const scoped =
    viewer && access?.readRule?.mode === "filter"
      ? createRowReader(table.columns, access.readRule, viewer.userId)
      : undefined;
  const ownerId = access?.readMode === "own" ? viewer?.userId : undefined;
  const includeOwner = !!(
    (ownRowsOnly && access?.canViewAll) ||
    (scoped && usesRowOwner(table))
  );
  const filter = filters?.length
    ? createRowFilter(table.columns, filters)
    : undefined;
  const rows: DatabaseRow[] = [];
  let nextOffset: number | undefined;
  // The cursor is an offset in the original order, also for searches and filters.
  // Stop as soon as we know there is one more matching row.
  const pageSize = needle || filter || scoped ? 100 : limit + 1;
  for (let cursor = offset; access?.readMode !== "none"; cursor += pageSize) {
    const page = await getDatabaseRowPage(
      tableId,
      {
        includeOwner,
        limit: pageSize,
        offset: cursor,
        ownerId,
        rowId,
      },
      options,
    );
    for (const [index, row] of page.entries()) {
      if (scoped && !scoped(row)) continue;
      if (filter && !filter(row)) continue;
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
  function ownership(owner: DatabaseRow["owner"]) {
    if (!viewer || !access) return;
    // Non-admin queries are restricted by both RLS and the caller's ID.
    const isMine = !access.canViewAll || owner?.userId === viewer.userId;
    if (isMine || !owner?.name) return { isMine };
    return { isMine, ownerName: owner.name };
  }
  return {
    ...(access && {
      rowAccess: {
        canEdit: access.canEdit,
        canViewAll: access.canViewAll,
        editorsReadOnly,
        ownRowsOnly,
      },
    }),
    appUrl: databaseAppPath(databaseId, tableId),
    columns: table.columns,
    databaseId,
    nextOffset,
    rows: rows.map(({ id, values, lock, owner }) => ({
      locked: !!lock,
      ...(access && ownRowsOnly && { ownership: ownership(owner) }),
      rowId: id,
      values,
    })),
    tableId,
  };
}
