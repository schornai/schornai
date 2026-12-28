import type { DatabaseOptions } from "./_types.ts";
import { changeDatabaseView } from "./changeDatabaseView.ts";
import { deleteDatabaseViewSchema } from "./views.ts";
import type { z } from "zod";

export async function deleteDatabaseView(
  input: z.infer<typeof deleteDatabaseViewSchema>,
  options: DatabaseOptions,
) {
  return changeDatabaseView(deleteDatabaseViewSchema.parse(input), options);
}
