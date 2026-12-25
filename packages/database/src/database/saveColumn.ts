import type { DatabaseOptions } from "./_types.ts";
import { replaceDatabaseColumns } from "./replaceDatabaseColumns.ts";
import { saveColumnSchema } from "./_schema.ts";
import type { z } from "zod";

export async function saveColumn(
  input: z.infer<typeof saveColumnSchema>,
  options: DatabaseOptions,
) {
  return replaceDatabaseColumns(saveColumnSchema.parse(input), options);
}
