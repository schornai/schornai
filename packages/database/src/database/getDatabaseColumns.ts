import type { DatabaseReader } from "./_types.ts";
import { getDatabaseTableDefinition } from "./getDatabaseTableDefinition.ts";

export async function getDatabaseColumns(
  target: { databaseId: string; tableId: string },
  options: DatabaseReader,
) {
  return (await getDatabaseTableDefinition(target, options)).columns;
}
