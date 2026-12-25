import type { DatabaseColumn } from "./_types.ts";

export function linkLabelColumn(columns: DatabaseColumn[]) {
  return (
    columns.find(({ type }) => type === "text") ??
    columns.find(({ type }) => type !== "link" && type !== "attachment")
  );
}
