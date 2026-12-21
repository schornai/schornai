import type { DatabaseReader, DatabaseRow } from "./_types.ts";
import { getDatabaseRowPage } from "./getDatabaseRowPage.ts";

// Page explicitly: PostgREST caps the result size even without a LIMIT.
export async function getDatabaseRows(
  tableId: string,
  options: DatabaseReader,
  { includeOwner = false } = {},
) {
  const rows: DatabaseRow[] = [];
  const limit = 500;
  while (true) {
    const page = await getDatabaseRowPage(
      tableId,
      { includeOwner, limit, offset: rows.length },
      options,
    );
    rows.push(...page);
    if (page.length < limit) return rows;
  }
}
