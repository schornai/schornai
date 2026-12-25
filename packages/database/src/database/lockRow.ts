import { addRowSchema, lockRowSchema } from "./_schema.ts";
import type { DatabaseOptions } from "./_types.ts";
import { changeDatabaseRow } from "./changeDatabaseRow.ts";
import { z } from "zod";

export async function lockRow(
  input: z.infer<typeof lockRowSchema>,
  options: DatabaseOptions,
) {
  const value = lockRowSchema.parse(input);
  const { data } = await changeDatabaseRow("lock", value, options);
  return z
    .object({ lockToken: z.uuid(), values: addRowSchema.shape.values })
    .parse(data);
}
