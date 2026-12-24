import type { CellValue, DatabaseColumn } from "./_types.ts";
import { attachmentSchema } from "./_attachmentSchema.ts";
import { z } from "zod";

const numeric = new Set(["currency", "number", "percent"]);
const time = z.union([
  z.iso.time({ precision: -1 }),
  z.iso.time({ precision: 0 }),
]);
export const attachmentImageTypes = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
]);

export function validateColumn(column: DatabaseColumn) {
  const { type, min, max, defaultValue, currency, options, targetTableId } =
    column;
  if (
    (type === "select" &&
      (!options?.length || new Set(options).size !== options.length)) ||
    (type === "link" &&
      (!targetTableId || targetTableId !== targetTableId.toLowerCase())) ||
    (type === "currency" &&
      currency &&
      !Intl.supportedValuesOf("currency").includes(currency)) ||
    (min !== undefined && max !== undefined && min > max) ||
    (defaultValue !== undefined &&
      (!numeric.has(type) || !validValue(column, defaultValue)))
  )
    throw new Error("DATABASE_INVALID_COLUMN");
}

/** A time column can supply the optional time for just one date in this table. */
export function validateColumnSet(columns: DatabaseColumn[]) {
  const names = new Set<string>();
  const availableTimes = new Set(
    columns.filter((c) => c.type === "time").map((c) => c.id),
  );
  for (const { name, type, timeColumnId } of columns) {
    if (names.has(name)) throw new Error("DATABASE_DUPLICATE_COLUMN");
    names.add(name);
    if (
      timeColumnId &&
      (type !== "date" || !availableTimes.delete(timeColumnId))
    )
      throw new Error("DATABASE_INVALID_COLUMN");
  }
}

export function validValue(column: DatabaseColumn, value: CellValue) {
  if (value === null) return true;
  switch (column.type) {
    case "number":
    case "currency":
    case "percent":
      return (
        typeof value === "number" &&
        (column.min === undefined || value >= column.min) &&
        (column.max === undefined || value <= column.max)
      );
    case "duration":
      return (
        typeof value === "number" && Number.isSafeInteger(value) && value >= 0
      );
    case "rating":
      return (
        typeof value === "number" &&
        value >= 0 &&
        value <= 5 &&
        Number.isInteger(value * (column.halfStars ? 2 : 1))
      );
    case "text":
      return typeof value === "string" && !/[\r\n]/.test(value);
    case "markdown":
      return typeof value === "string";
    case "phone":
      return (
        typeof value === "string" &&
        /^[+0-9() .\-/#*x]+$/.test(value) &&
        /[0-9]/.test(value)
      );
    case "url":
      return z.httpUrl().safeParse(value).success;
    case "email":
      return z.email().safeParse(value).success;
    case "checkbox":
      return typeof value === "boolean";
    case "link":
      return (
        typeof value === "string" &&
        value === value.toLowerCase() &&
        z.uuid().safeParse(value).success
      );
    case "date":
      return z.iso.date().safeParse(value).success;
    case "time":
      return time.safeParse(value).success;
    case "select":
      return column.multiple
        ? Array.isArray(value) &&
            new Set<unknown>(value).size === value.length &&
            value.every(
              (option) =>
                typeof option === "string" && column.options?.includes(option),
            )
        : typeof value === "string" && column.options?.includes(value);
    case "attachment": {
      const parsed = z
        .array(attachmentSchema)
        .max(column.multiple ? 10 : 1)
        .safeParse(value);
      return (
        parsed.success &&
        new Set(parsed.data.map((file) => file.path)).size ===
          parsed.data.length &&
        parsed.data.every(
          (file) => !column.imagesOnly || attachmentImageTypes.has(file.type),
        )
      );
    }
  }
}

/** Null clears a cell, including one with a configured default. Defaults only
 * apply to omitted cells during creation, never to a partial update. */
export function validateCells(
  columns: DatabaseColumn[],
  values: Record<string, CellValue>,
  create = false,
) {
  const result = { ...values };
  for (const [id, value] of Object.entries(values)) {
    const column = columns.find((c) => c.id === id);
    if (!column || !validValue(column, value))
      throw new Error("DATABASE_INVALID_CELL");
  }
  if (create)
    for (const column of columns) {
      if (column.defaultValue !== undefined && !(column.id in result))
        result[column.id] = column.defaultValue;
    }
  return result;
}
