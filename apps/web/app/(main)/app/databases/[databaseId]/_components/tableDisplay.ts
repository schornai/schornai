import type { ColumnLayout } from "@schornio/aibox-package-database/config/viewPreferences";
import type {
  CellValue,
  DatabaseColumn,
  DatabaseRow,
  DatabaseTable,
} from "@schornio/aibox-package-database/database/_types";
import {
  type GroupSortFunctions,
  NO_GROUP_KEY,
} from "@/lib/groupSortView/hook";

// Resolve saved IDs against the current schema, including changes made while the view is open.
export function columnLayout(
  columns: DatabaseColumn[],
  saved: ColumnLayout = [],
): ColumnLayout {
  const remaining = new Set(columns.map(({ id }) => id));
  const layout = saved.filter(({ id }) => remaining.delete(id));
  for (const id of remaining) layout.push({ id, hidden: false });
  return layout;
}

export function canGroupColumn(type: DatabaseColumn["type"]) {
  return ![
    "markdown",
    "attachment",
    "number",
    "currency",
    "percent",
    "duration",
    "time",
  ].includes(type);
}

export function isNumeric(type: DatabaseColumn["type"]) {
  return type === "number" || type === "percent" || type === "currency";
}

function numberFormatter(column: DatabaseColumn, locale: string) {
  const scale = column.scale ?? 0;
  const suffix = { 0: "", 3: "k", 6: "M", 9: "G" }[scale];
  const format = new Intl.NumberFormat(locale, {
    currency: column.currency ?? "EUR",
    maximumFractionDigits: column.fixedDecimals ?? 20,
    minimumFractionDigits: column.fixedDecimals ?? 0,
    roundingMode: "halfExpand",
    style:
      column.type === "number"
        ? "decimal"
        : column.type === "currency"
          ? "currency"
          : "percent",
  });
  return (value: number) => {
    // Shift the decimal exponent before rounding so ties survive percentage and SI scaling.
    const [digits, exponent] = String(value).split("e");
    const numeric =
      `${digits}e${Number(exponent ?? 0) - scale - (column.type === "percent" ? 2 : 0)}` as `${number}`;
    const parts = format.formatToParts(numeric);
    const lastDigit = parts.findLastIndex(
      ({ type }) => type === "integer" || type === "fraction",
    );
    return parts
      .map(({ value }, index) => (index === lastDigit ? value + suffix : value))
      .join("");
  };
}

function durationFormatter(locale: string) {
  const units = ["hour", "minute", "second"].map(
    (unit) =>
      new Intl.NumberFormat(locale, {
        style: "unit",
        unit,
        unitDisplay: "short",
      }),
  );
  return (seconds: number) =>
    [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map((count, index) =>
        count || (seconds === 0 && index === 2)
          ? units[index]!.format(count)
          : "",
      )
      .filter(Boolean)
      .join(" ");
}

export function linkOptions(
  table: DatabaseTable | undefined,
  locale: string,
  checkboxLabels: [string, string],
) {
  if (!table) return [];
  const firstText =
    table.columns.find(({ type }) => type === "text") ??
    table.columns.find(({ type }) => type !== "link" && type !== "attachment");
  const display =
    firstText && columnDisplay(firstText, [], locale, checkboxLabels);
  const names = table.rows.map((row) =>
    firstText && display ? display(row.values[firstText.id]) || row.id : row.id,
  );
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const name of names) {
    if (seen.has(name)) duplicates.add(name);
    seen.add(name);
  }
  return table.rows.map(({ id }, index) => {
    const name = names[index]!;
    return {
      label: duplicates.has(name) ? `${name} · ${id.slice(0, 8)}` : name,
      value: id,
    };
  });
}

function columnDisplay(
  column: DatabaseColumn,
  tables: DatabaseTable[],
  locale: string,
  checkboxLabels: [string, string],
): (value: CellValue | undefined) => string {
  const formatNumber = isNumeric(column.type)
    ? numberFormatter(column, locale)
    : undefined;
  const formatDuration =
    column.type === "duration" ? durationFormatter(locale) : undefined;
  const formatDate =
    column.type === "date" || column.type === "time"
      ? new Intl.DateTimeFormat(locale, {
          timeZone: "UTC",
          ...(column.type === "date"
            ? { dateStyle: "medium" }
            : { timeStyle: "medium" }),
        })
      : undefined;
  const links =
    column.type === "link"
      ? new Map(
          linkOptions(
            tables.find(({ id }) => id === column.targetTableId),
            locale,
            checkboxLabels,
          ).map(({ value, label }) => [value, label]),
        )
      : undefined;
  return (value: CellValue | undefined) => {
    if (value == null) return "";
    if (Array.isArray(value))
      return value
        .map((item) => (typeof item === "string" ? item : item.name))
        .join(", ");
    if (typeof value === "boolean") return checkboxLabels[Number(value)]!;
    if (typeof value === "number")
      return (
        (formatNumber ?? formatDuration)?.(value) ??
        value.toLocaleString(locale)
      );
    if (formatDate)
      return formatDate.format(
        new Date(
          column.type === "time"
            ? `2000-01-01T${value}Z`
            : `${value}T00:00:00Z`,
        ),
      );
    return links?.get(value) ?? value;
  };
}

export function tableDisplay(
  table: DatabaseTable,
  tables: DatabaseTable[],
  locale: string,
  checkboxLabels: [string, string],
) {
  const formatters = new Map(
    table.columns.map((column) => [
      column.id,
      columnDisplay(column, tables, locale, checkboxLabels),
    ]),
  );
  const collator = new Intl.Collator(locale, { numeric: true });
  const preview = (id: string, row: DatabaseRow) =>
    formatters.get(id)?.(row.values[id]) ?? "";
  const functions: GroupSortFunctions<DatabaseRow, string, string> = {
    group: (id, row) => {
      const value = row.values[id];
      if (Array.isArray(value))
        return new Set(
          value.filter((item): item is string => typeof item === "string"),
        );
      return preview(id, row) || NO_GROUP_KEY;
    },
    groupSort: (_, a, b) => collator.compare(a, b),
    sort: (id, a, b) => {
      const x = a.values[id],
        y = b.values[id];
      if (typeof x === "number" && typeof y === "number") return x - y;
      if (
        typeof x === "string" &&
        typeof y === "string" &&
        table.columns.some(
          (c) => c.id === id && (c.type === "date" || c.type === "time"),
        )
      )
        return x.localeCompare(y);
      return collator.compare(preview(id, a), preview(id, b));
    },
  };
  return { functions, preview };
}
