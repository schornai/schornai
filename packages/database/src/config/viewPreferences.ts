import { rowFiltersSchema } from "../database/rowFilters.ts";
import { z } from "zod/mini";

const columnLayoutSchema = z.array(
  z.object({
    hidden: z.boolean(),
    id: z.string().check(z.minLength(1)),
    separateTime: z.optional(z.boolean()),
  }),
);
export type ColumnLayout = z.infer<typeof columnLayoutSchema>;

export const preferencesSchema = z.optional(
  z.object({
    columns: z.optional(columnLayoutSchema),
    filters: z.optional(rowFiltersSchema),
    group: z.optional(z.string()),
    sort: z.optional(z.string()),
    view: z.optional(z.string()),
  }),
);
