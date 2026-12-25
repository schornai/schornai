import { appColorSchema, appIconSchema } from "../_shared/_schema.ts";
import { attachmentSchema } from "./_attachmentSchema.ts";
import { rowAccessSchema } from "./rowAccess.ts";
import { z } from "zod";

const name = z.string().trim().min(1).max(200);
export const saveDatabaseSchema = z.object({
  color: z.optional(appColorSchema),
  description: z.string().max(10000),
  icon: z.optional(appIconSchema),
  id: z.uuid().optional(),
  name,
  workspaceId: z.string().min(1),
});
export const deleteDatabaseSchema = z.object({ databaseId: z.uuid() });
// Automation runs always use UUIDs. A legacy text chat ID cannot identify
// a run and must not prevent a normal agent write or undo.
export const rowAutomationActivityIdSchema = z
  .uuid()
  .optional()
  .catch(undefined);
const tableSettings = z.object({
  editorsReadOnly: z.boolean().optional(),
  ownRowsOnly: z.boolean().optional(),
  rowAccess: rowAccessSchema.optional(),
});
function singleAccessFormat({
  editorsReadOnly,
  ownRowsOnly,
  rowAccess,
}: z.infer<typeof tableSettings>) {
  return (
    rowAccess === undefined ||
    (editorsReadOnly === undefined && ownRowsOnly === undefined)
  );
}
export const addTableSchema = deleteDatabaseSchema
  .extend({
    ...tableSettings.shape,
    name,
  })
  .refine(singleAccessFormat);
export const databaseTableSchema = deleteDatabaseSchema.extend({
  tableId: z.uuid(),
});
export const setTableRowAccessSchema = databaseTableSchema
  .extend(tableSettings.shape)
  .refine(singleAccessFormat)
  .refine(
    ({ editorsReadOnly, ownRowsOnly, rowAccess }) =>
      editorsReadOnly !== undefined ||
      ownRowsOnly !== undefined ||
      rowAccess !== undefined,
  );
const changeScope = z.enum(["rows", "columns"]);
export const getDatabaseChangesSchema = databaseTableSchema.extend({
  offset: z.number().int().min(0).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  scope: changeScope.optional(),
});
export const undoDatabaseChangeSchema = databaseTableSchema.extend({
  changeId: z.uuid(),
  scope: changeScope,
});

export const columnTypeSchema = z.enum([
  "number",
  "currency",
  "percent",
  "text",
  "markdown",
  "phone",
  "email",
  "url",
  "checkbox",
  "select",
  "rating",
  "attachment",
  "date",
  "time",
  "duration",
  "link",
]);
export const databaseColumnSchema = z.object({
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .optional(),
  defaultValue: z.number().optional(),
  description: z.string().max(10000).optional(),
  fixedDecimals: z.number().int().min(0).max(20).optional(),
  halfStars: z.boolean().optional(),
  id: z.uuid(),
  imagesOnly: z.boolean().optional(),
  max: z.number().optional(),
  min: z.number().optional(),
  multiple: z.boolean().optional(),
  name,
  options: z.array(name).min(1).max(500).optional(),
  scale: z
    .union([z.literal(0), z.literal(3), z.literal(6), z.literal(9)])
    .optional(),
  targetTableId: z.uuid().optional(),
  timeColumnId: z.uuid().optional(),
  type: columnTypeSchema,
  useGrouping: z.boolean().optional(),
});
export const saveColumnSchema = databaseTableSchema
  .extend({
    column: databaseColumnSchema.partial({ id: true }),
    expectedColumn: databaseColumnSchema.optional(),
    newTimeColumnName: name.optional(),
  })
  .refine(({ column, expectedColumn }) => column.id === expectedColumn?.id, {
    path: ["expectedColumn"],
    message:
      "Include the original column definition only when updating an existing column.",
  });
export const databaseColumnTargetSchema = databaseTableSchema.extend({
  columnId: z.uuid(),
});
export const deleteColumnSchema = databaseColumnTargetSchema.extend({
  expectedColumn: databaseColumnSchema,
});
export { attachmentSchema };
export const cellValueSchema = z.union([
  z.number(),
  z.boolean(),
  z.string().max(100000),
  z.array(z.string().max(200)).max(500),
  z.array(attachmentSchema).max(10),
  z.null(),
]);
export const addRowSchema = databaseTableSchema.extend({
  values: z.record(z.uuid(), cellValueSchema),
});
export const deleteRowSchema = databaseTableSchema.extend({ rowId: z.uuid() });
export const lockRowSchema = deleteRowSchema.extend({
  lockToken: z.uuid().optional(),
});
export const releaseRowSchema = lockRowSchema.required({ lockToken: true });
export const updateRowSchema = lockRowSchema.extend({
  values: addRowSchema.shape.values,
});
