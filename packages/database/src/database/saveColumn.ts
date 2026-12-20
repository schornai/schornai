import type { DatabaseOptions } from "./_types.ts";
import { replaceDatabaseColumns } from "./replaceDatabaseColumns.ts";
import { saveColumnSchema } from "./_schema.ts";
import type { z } from "zod";

export async function saveColumn(
  input: z.infer<typeof saveColumnSchema>,
  options: DatabaseOptions,
) {
  const value = saveColumnSchema.parse(input);
  const column = {
    ...value.column,
    id: value.column.id ?? crypto.randomUUID(),
  };
  return replaceDatabaseColumns(
    value,
    {
      column,
      create: !value.column.id,
      newTimeColumnName: value.newTimeColumnName,
    },
    options,
  );
}
