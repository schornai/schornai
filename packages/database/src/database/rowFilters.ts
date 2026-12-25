import type { CellValue, DatabaseColumn, DatabaseRow } from "./_types.ts";
import { validValue } from "./_validation.ts";
import { z } from "zod/mini";

export const maxRowFilters = 20;
export const maxFilterText = 500;
const empty = ["isEmpty", "isNotEmpty"] as const;
const equality = ["equals", "notEquals", ...empty] as const;
const ordered = ["gt", "gte", "lt", "lte"] as const;
const text = ["contains", "notContains"] as const;
const current = ["isCurrentUser", "isNotCurrentUser"] as const;
const ordinary = [...text, ...equality, ...ordered] as const;
type Operator = (typeof ordinary)[number] | (typeof current)[number];
export const ownerColumn: DatabaseColumn = {
  id: "$owner",
  name: "Owner",
  type: "text",
};
const parenthesisCount = z.optional(
  z.int().check(z.minimum(1), z.maximum(maxRowFilters)),
);

function rowFilterSchema(operators: readonly Operator[]) {
  return z
    .strictObject({
      close: parenthesisCount,
      columnId: z.string().check(z.minLength(1), z.maxLength(100)),
      join: z.optional(z.enum(["and", "or"])),
      open: parenthesisCount,
      operator: z.enum(operators),
      value: z.optional(
        z.union([
          z.string().check(z.minLength(1), z.maxLength(maxFilterText)),
          z.number(),
          z.boolean(),
        ]),
      ),
    })
    .check(
      z.refine(
        ({ operator, value }) =>
          needsFilterValue(operator) === (value !== undefined),
      ),
    );
}
export type RowFilter = z.infer<ReturnType<typeof rowFilterSchema>>;
export const rowFiltersSchema = z
  .array(rowFilterSchema(ordinary))
  .check(z.maxLength(maxRowFilters), z.refine(balancedGroups));
export const accessFiltersSchema = z
  .array(rowFilterSchema([...ordinary, ...current]))
  .check(z.minLength(1), z.maxLength(maxRowFilters), z.refine(balancedGroups));

function balancedGroups(filters: RowFilter[]) {
  if (filters[0]?.join !== undefined) return false;
  let depth = 0;
  for (const { open, close } of filters) {
    depth += open ?? 0;
    if (depth > maxRowFilters) return false;
    depth -= close ?? 0;
    if (depth < 0) return false;
  }
  return depth === 0;
}

export function needsFilterValue(operator: Operator) {
  return (
    operator !== "isEmpty" &&
    operator !== "isNotEmpty" &&
    operator !== "isCurrentUser" &&
    operator !== "isNotCurrentUser"
  );
}

export function filterOperators(
  type: DatabaseColumn["type"],
  access = false,
): readonly RowFilter["operator"][] {
  switch (type) {
    case "text":
      return access
        ? [...text, ...equality, ...current]
        : [...text, ...equality];
    case "link":
    case "select":
    case "checkbox":
      return equality;
    case "number":
    case "currency":
    case "percent":
    case "rating":
    case "duration":
    case "date":
    case "time":
      return ["equals", "notEquals", ...ordered, ...empty];
    default:
      return [...text, ...equality];
  }
}

/** Recheck saved conditions against the live column definition after schema changes. */
export function validRowFilter(
  column: DatabaseColumn | undefined,
  { operator, value }: RowFilter,
  access = false,
) {
  if (!column) return false;
  if (column.id === ownerColumn.id)
    return (
      access &&
      value === undefined &&
      (operator === "isCurrentUser" || operator === "isNotCurrentUser")
    );
  if (!filterOperators(column.type, access).includes(operator)) return false;
  if (!needsFilterValue(operator)) return value === undefined;
  if (value === undefined) return false;
  switch (column.type) {
    case "number":
    case "currency":
    case "percent":
      // Comparison thresholds can be outside the allowed range for new cells.
      return typeof value === "number" && Number.isFinite(value);
    case "date":
    case "time":
    case "duration":
    case "rating":
    case "checkbox":
    case "link":
      return validValue(column, value) ?? false;
    case "select":
      return typeof value === "string" && !!column.options?.includes(value);
    default:
      return (
        typeof value === "string" &&
        value.length > 0 &&
        value.length <= maxFilterText
      );
  }
}

function condition(column: DatabaseColumn, { operator, value }: RowFilter) {
  const normalize = (item: string | number | boolean) => {
    if (typeof item !== "string") return item;
    if (column.type === "select" || column.type === "link") return item;
    if (column.type === "time" && item.length === 5) return item + ":00";
    return item.toLowerCase();
  };
  const expected = value === undefined ? undefined : normalize(value);
  const matches = (item: string | number | boolean) => {
    const actual = normalize(item);
    switch (operator) {
      case "contains":
      case "notContains":
        return (
          typeof actual === "string" &&
          typeof expected === "string" &&
          actual.includes(expected)
        );
      case "gt":
        return expected !== undefined && actual > expected;
      case "gte":
        return expected !== undefined && actual >= expected;
      case "lt":
        return expected !== undefined && actual < expected;
      case "lte":
        return expected !== undefined && actual <= expected;
      default:
        return actual === expected;
    }
  };
  return (cell: CellValue | undefined) => {
    if (cell == null || cell === "" || (Array.isArray(cell) && !cell.length))
      return operator === "isEmpty";
    if (!needsFilterValue(operator)) return operator === "isNotEmpty";
    const found = Array.isArray(cell)
      ? cell.some((item) =>
          matches(typeof item === "string" ? item : item.name),
        )
      : matches(cell);
    return operator === "notContains" || operator === "notEquals"
      ? !found
      : found;
  };
}

// Each level is a list of alternatives. Each alternative requires all its terms.
// The flat wire format keeps legacy filters and non-recursive tool schemas usable.
type Expression = (number | Expression)[][];

function expression(filters: RowFilter[]) {
  const root: Expression = [[]];
  const stack = [root];
  for (const [index, { join, open = 0, close = 0 }] of filters.entries()) {
    let current = stack.at(-1)!;
    if (join === "or") current.push([]);
    for (let i = 0; i < open; i++) {
      const group: Expression = [[]];
      current.at(-1)!.push(group);
      stack.push(group);
      current = group;
    }
    current.at(-1)!.push(index);
    stack.length -= close;
  }
  return root;
}

/** Remove deleted or obsolete conditions without losing the OR between surviving alternatives. */
export function retainRowFilters(
  filters: RowFilter[],
  keep: (filter: RowFilter, index: number) => boolean,
) {
  const kept = filters.map(keep);
  if (kept.every(Boolean)) return filters;
  function visit(group: Expression): RowFilter[] {
    const result: RowFilter[] = [];
    for (const terms of group) {
      const start = result.length;
      for (const term of terms) {
        if (typeof term === "number") {
          if (kept[term]) {
            const { columnId, operator, value } = filters[term]!;
            result.push({ columnId, operator, value });
          }
        } else {
          const nested = visit(term);
          if (nested.length > 1) {
            const first = nested[0]!;
            const last = nested.at(-1)!;
            first.open = (first.open ?? 0) + 1;
            last.close = (last.close ?? 0) + 1;
          }
          result.push(...nested);
        }
      }
      if (start > 0 && result.length > start) result[start]!.join = "or";
    }
    return result;
  }
  return visit(expression(filters));
}

/** Build once per query. Validate every branch, including short-circuited alternatives. */
export function createRowFilter(
  columns: DatabaseColumn[],
  filters: RowFilter[],
  userId?: string,
) {
  const access = userId !== undefined;
  const schema = access ? accessFiltersSchema : rowFiltersSchema;
  if (!schema.safeParse(filters).success)
    throw new Error("DATABASE_INVALID_FILTER");
  const checks = filters.map((filter) => {
    const owner = filter.columnId === ownerColumn.id;
    const column = owner
      ? ownerColumn
      : columns.find(({ id }) => id === filter.columnId);
    if (!column || !validRowFilter(column, filter, access))
      throw new Error("DATABASE_INVALID_FILTER");
    if (
      filter.operator === "isCurrentUser" ||
      filter.operator === "isNotCurrentUser"
    ) {
      return (row: DatabaseRow) => {
        const value = owner ? row.owner?.userId : row.values[column.id];
        if (!userId || typeof value !== "string" || !value) return false;
        const mine = value.toLowerCase() === userId.toLowerCase();
        return filter.operator === "isCurrentUser" ? mine : !mine;
      };
    }
    const test = condition(column, filter);
    return (row: DatabaseRow) => test(row.values[column.id]);
  });
  function matches(group: Expression, row: DatabaseRow): boolean {
    return group.some((terms) =>
      terms.every((term) =>
        typeof term === "number" ? checks[term]!(row) : matches(term, row),
      ),
    );
  }
  const root = expression(filters);
  return (row: DatabaseRow) => matches(root, row);
}
