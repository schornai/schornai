import { z } from "zod/mini";

const columnLayoutSchema = z.array(
  z.object({ id: z.string().check(z.minLength(1)), hidden: z.boolean() }),
);
export type ColumnLayout = z.infer<typeof columnLayoutSchema>;

export const preferencesSchema = z.optional(
  z.object({
    group: z.optional(z.string()),
    sort: z.optional(z.string()),
    view: z.optional(z.string()),
    columns: z.optional(columnLayoutSchema),
  }),
);
