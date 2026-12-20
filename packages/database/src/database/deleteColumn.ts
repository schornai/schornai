import type { DatabaseOptions } from "./_types.ts";
import { deleteColumnSchema } from "./_schema.ts";
import { replaceDatabaseColumns } from "./replaceDatabaseColumns.ts";
import type { z } from "zod";

export async function deleteColumn(
  input: z.infer<typeof deleteColumnSchema>,
  options: DatabaseOptions,
) {
  const value = deleteColumnSchema.parse(input);
  return replaceDatabaseColumns(value, { removeId: value.columnId }, options);
}
