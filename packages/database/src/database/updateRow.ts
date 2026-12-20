import type { DatabaseOptions } from "./_types.ts";
import { changeDatabaseRow } from "./changeDatabaseRow.ts";
import { updateRowSchema } from "./_schema.ts";
import type { z } from "zod";

export async function updateRow(
  input: z.infer<typeof updateRowSchema>,
  options: DatabaseOptions,
) {
  const value = updateRowSchema.parse(input);
  const { id } = await changeDatabaseRow("update", value, options);
  return { id };
}
