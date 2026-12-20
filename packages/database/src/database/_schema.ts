import { appColorSchema, appIconSchema } from "../_shared/_schema.ts";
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
export const addTableSchema = deleteDatabaseSchema.extend({ name });
export const databaseTableSchema = deleteDatabaseSchema.extend({
  tableId: z.uuid(),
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
});
export const saveColumnSchema = databaseTableSchema.extend({
  column: databaseColumnSchema.partial({ id: true }),
  newTimeColumnName: name.optional(),
});
export const deleteColumnSchema = databaseTableSchema.extend({
  columnId: z.uuid(),
});
export const attachmentSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(255)
    .regex(/^[^/\\\r\n]+$/),
  path: z.string().max(160),
  size: z
    .number()
    .int()
    .positive()
    .max(20 * 1024 * 1024),
  type: z.string().max(255),
});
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
