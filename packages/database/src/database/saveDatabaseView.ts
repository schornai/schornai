import type { DatabaseOptions } from "./_types.ts";
import { changeDatabaseView } from "./changeDatabaseView.ts";
import { saveDatabaseViewSchema } from "./views.ts";
import type { z } from "zod";

export async function saveDatabaseView(
  input: z.infer<typeof saveDatabaseViewSchema>,
  options: DatabaseOptions,
) {
  return changeDatabaseView(saveDatabaseViewSchema.parse(input), options);
}
