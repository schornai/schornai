import type { DatabaseOptions } from "./_types.ts";
import { addRowSchema } from "./_schema.ts";
import { changeDatabaseRow } from "./changeDatabaseRow.ts";
import type { z } from "zod";

export async function addRow(
  input: z.infer<typeof addRowSchema>,
  options: DatabaseOptions,
) {
  const value = addRowSchema.parse(input);
  const { id } = await changeDatabaseRow(
    "add",
    { ...value, rowId: crypto.randomUUID() },
    options,
  );
  return { id };
}
