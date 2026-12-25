import type { DatabaseColumn, DatabaseRow, DatabaseTable } from "./_types.ts";
import {
  accessFiltersSchema,
  createRowFilter,
  ownerColumn,
  validRowFilter,
} from "./rowFilters.ts";
import { z } from "zod";

const rule = z.union([
  z.strictObject({ mode: z.enum(["all", "none", "own"]) }),
  z.strictObject({ filters: accessFiltersSchema, mode: z.literal("filter") }),
]);
export const rowAccessSchema = z.strictObject({
  editorRead: rule,
  editorWrite: rule,
  userRead: rule,
});
export type RowAccess = z.infer<typeof rowAccessSchema>;
export type RowAccessRule = z.infer<typeof rule>;
const mode = z.enum(["all", "own", "none", "filter"]);
export const accessModesSchema = z.strictObject({
  editorRead: mode,
  editorWrite: mode,
  showOwner: z.boolean(),
  userRead: mode,
});
export type AccessModes = z.infer<typeof accessModesSchema>;
type TableAccess = Pick<
  DatabaseTable,
  "rowAccess" | "accessModes" | "ownRowsOnly" | "editorsReadOnly"
>;

/** Legacy settings remain authoritative until a complete policy is saved. */
export function accessForTable(table: TableAccess): RowAccess {
  const mode = table.ownRowsOnly ? "own" : "all";
  return (
    table.rowAccess ?? {
      editorRead: { mode },
      editorWrite: { mode: table.editorsReadOnly ? "none" : "all" },
      userRead: { mode },
    }
  );
}

export function usesRowOwner(table: TableAccess) {
  if (table.accessModes) return table.accessModes.showOwner;
  return Object.values(accessForTable(table)).some(
    (rule) =>
      rule.mode === "own" ||
      (rule.mode === "filter" &&
        rule.filters.some(({ columnId }) => columnId === ownerColumn.id)),
  );
}

/** Unprivileged readers get modes and per-row decisions, never predicates. */
export function accessModesForTable(table: TableAccess): AccessModes {
  if (table.accessModes) return table.accessModes;
  const { userRead, editorRead, editorWrite } = accessForTable(table);
  return {
    editorRead: editorRead.mode,
    editorWrite: editorWrite.mode,
    showOwner: usesRowOwner(table),
    userRead: userRead.mode,
  };
}

/** Reject an obsolete condition even in an unused branch. Never drop conditions
 * from an access policy as we do for personal display preferences. */
export function validateRowAccess(
  columns: DatabaseColumn[],
  access: RowAccess,
) {
  const definitions = new Map(
    [...columns, ownerColumn].map((column) => [column.id, column]),
  );
  for (const rule of Object.values(access)) {
    if (
      rule.mode === "filter" &&
      rule.filters.some(
        (filter) =>
          !validRowFilter(definitions.get(filter.columnId), filter, true),
      )
    )
      throw new Error("DATABASE_INVALID_ROW_ACCESS");
  }
}

export function createRowReader(
  columns: DatabaseColumn[],
  rule: RowAccessRule,
  userId: string,
) {
  switch (rule.mode) {
    case "all":
      return () => true;
    case "none":
      return () => false;
    case "own":
      return (row: DatabaseRow) => row.owner?.userId === userId;
    case "filter":
      return createRowFilter(columns, rule.filters, userId);
  }
}

/** Editor affordances and previews. SQL rechecks both versions on write. */
export function createRowWriter(
  table: TableAccess & Pick<DatabaseTable, "columns">,
  userId: string,
) {
  const { editorRead, editorWrite } = accessForTable(table);
  const read = createRowReader(table.columns, editorRead, userId);
  const write = createRowReader(table.columns, editorWrite, userId);
  return (row: DatabaseRow) => read(row) && write(row);
}
