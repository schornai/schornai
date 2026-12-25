import type { DatabaseOptions } from "./_types.ts";
import { changeDatabaseRow } from "./changeDatabaseRow.ts";
import { releaseRowSchema } from "./_schema.ts";
import type { z } from "zod";

export async function releaseRow(
  input: z.infer<typeof releaseRowSchema>,
  options: DatabaseOptions,
) {
  const value = releaseRowSchema.parse(input);
  const { id } = await changeDatabaseRow("release", value, options);
  return { id };
}
