import type { RowWriteOptions } from "./_types.ts";
import { changeDatabaseRow } from "./changeDatabaseRow.ts";
import { deleteRowSchema } from "./_schema.ts";
import type { z } from "zod";

export async function deleteRow(
  input: z.infer<typeof deleteRowSchema>,
  options: RowWriteOptions,
) {
  const value = deleteRowSchema.parse(input);
  const { id } = await changeDatabaseRow("delete", value, options);
  return { id };
}
