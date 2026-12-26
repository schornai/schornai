import type {
  DatabaseRow,
  DatabaseTable,
} from "@schornio/aibox-package-database/database/_types";

// Rows and board orders are separate reads. Keep only visible entries,
// appending new arrivals in source order without moving a trailing Unassigned.
export function inBoardOrder<T>(
  items: T[],
  order: (string | null)[] | undefined,
  key: (item: T) => string | null,
) {
  if (!order) return items;
  const remaining = new Map(items.map((item) => [key(item), item]));
  const ordered: T[] = [];
  for (const id of order) {
    if (id === null && order.at(-1) === null) continue;
    const item = remaining.get(id);
    if (!item) continue;
    ordered.push(item);
    remaining.delete(id);
  }
  return ordered.concat([...remaining.values()]);
}

export function previewCardMove(
  table: DatabaseTable,
  rowId: string,
  values: DatabaseRow["values"],
  beforeRowId: string | null,
): DatabaseTable {
  const order = inBoardOrder(table.rows, table.kanbanOrder, (row) => row.id)
    .map((row) => row.id)
    .filter((id) => id !== rowId);
  const index = beforeRowId ? order.indexOf(beforeRowId) : -1;
  order.splice(index < 0 ? order.length : index, 0, rowId);
  return {
    ...table,
    kanbanOrder: order,
    rows: table.rows.map((row) =>
      row.id === rowId ? { ...row, values: { ...row.values, ...values } } : row,
    ),
  };
}
