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
import {
  accessModesForTable,
  createRowWriter,
} from "@schornio/aibox-package-database/database/rowAccess";
import type { ColumnLayout } from "@schornio/aibox-package-database/config/viewPreferences";
import { linkLabelColumn } from "@schornio/aibox-package-database/database/linkLabelColumn";

// Resolve saved IDs against the current schema, including changes made while the view is open.
export function columnLayout(
  columns: DatabaseColumn[],
  saved: ColumnLayout = [],
): ColumnLayout {
  const remaining = new Set(columns.map(({ id }) => id));
  const layout = saved.filter(({ id }) => remaining.delete(id));
  for (const id of remaining) layout.push({ hidden: false, id });
  return layout;
}

// Keep the full order in preferences so a split time column regains its position.
export function displayedLayout(
  columns: DatabaseColumn[],
  layout: ColumnLayout,
) {
  const byId = new Map(columns.map((column) => [column.id, column]));
  const dateByTime = new Map<string, DatabaseColumn>();
  const merged = new Map<string, string>();
  for (const { id, separateTime } of layout) {
    const date = byId.get(id);
    if (!date?.timeColumnId) continue;
    dateByTime.set(date.timeColumnId, date);
    if (!separateTime) merged.set(date.timeColumnId, id);
  }
  return {
    byId,
    dateByTime,
    items: layout.filter(({ id }) => !merged.has(id)),
    merged,
  };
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
    useGrouping: column.useGrouping,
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
  const firstText = linkLabelColumn(table.columns);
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

export function columnDisplay(
  column: DatabaseColumn,
  tables: DatabaseTable[],
  locale: string,
  checkboxLabels: [string, string],
  unavailable = "—",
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
    return links ? (links.get(value) ?? unavailable) : value;
  };
}

function timeKey(value: CellValue | undefined) {
  if (typeof value !== "string") return "";
  return value.length === 5 ? value + ":00" : value;
}

export function tableDisplay(
  table: DatabaseTable,
  tables: DatabaseTable[],
  locale: string,
  checkboxLabels: [string, string],
  layout = columnLayout(table.columns),
  unavailable?: string,
) {
  const { byId, dateByTime, merged, items } = displayedLayout(
    table.columns,
    layout,
  );
  const columns = items
    .filter((item) => !item.hidden)
    .map(({ id }) => {
      const column = byId.get(id)!;
      return { column, editor: dateByTime.get(id) ?? column };
    });
  const shortTime = merged.size
    ? new Intl.DateTimeFormat(locale, {
        timeStyle: "short",
        timeZone: "UTC",
      })
    : undefined;
  const formatters = new Map(
    table.columns.map((column) => [
      column.id,
      columnDisplay(column, tables, locale, checkboxLabels, unavailable),
    ]),
  );
  const collator = new Intl.Collator(locale, { numeric: true });
  const formatCell = (id: string, row: DatabaseRow) =>
    formatters.get(id)?.(row.values[id]) ?? "";
  function preview(id: string, row: DatabaseRow) {
    const text = formatCell(id, row);
    const timeId = byId.get(id)?.timeColumnId;
    if (!timeId || !merged.has(timeId)) return text;
    const time = row.values[timeId];
    if (typeof time !== "string") return text;
    const clock =
      shortTime && timeKey(time).endsWith(":00")
        ? shortTime.format(new Date(`2000-01-01T${time}Z`))
        : formatCell(timeId, row);
    return text ? `${text} · ${clock}` : clock;
  }
  // A sort or filter may point to a time folded into its date.
  const headerId = (id: string) => merged.get(id) ?? id;
  function headerSort(sort?: string) {
    if (!sort) return sort;
    const [id = "", direction] = sort.split(":");
    const header = headerId(id);
    return header === id ? sort : `${header}:${direction}`;
  }
  const functions: GroupSortFunctions<DatabaseRow, string, string> = {
    group: (id, row) => {
      const value = row.values[id];
      if (Array.isArray(value))
        return new Set(
          value.filter((item): item is string => typeof item === "string"),
        );
      return formatCell(id, row) || NO_GROUP_KEY;
    },
    groupSort: (_, a, b) => collator.compare(a, b),
    sort: (key, a, b) => {
      const id = headerId(key);
      const x = a.values[id],
        y = b.values[id];
      if (typeof x === "number" && typeof y === "number") return x - y;
      const column = byId.get(id);
      if (column?.type === "time") return timeKey(x).localeCompare(timeKey(y));
      if (column?.type === "date") {
        const order = (typeof x === "string" ? x : "").localeCompare(
          typeof y === "string" ? y : "",
        );
        if (order || !column.timeColumnId) return order;
        return timeKey(a.values[column.timeColumnId]).localeCompare(
          timeKey(b.values[column.timeColumnId]),
        );
      }
      return collator.compare(formatCell(id, a), formatCell(id, b));
    },
  };
  return {
    byId,
    columns,
    formatCell,
    functions,
    headerId,
    headerSort,
    preview,
  };
}

/** Grid and view controls must honor the server's per-row projection. Only
 * fixtures and legacy tables with a complete rule can derive it locally. */
export function editableTable(
  table: DatabaseTable,
  userId: string,
  canEditWorkspace: boolean,
  canConfigure: boolean,
) {
  const access = accessModesForTable(table);
  const canWrite =
    canConfigure ||
    (canEditWorkspace &&
      access.editorRead !== "none" &&
      access.editorWrite !== "none");
  const checkWrite =
    canWrite && !canConfigure && !table.accessModes
      ? createRowWriter(table, userId)
      : undefined;
  const writableRows = new Map<string, DatabaseRow>();
  const rowNumbers = new Map<string, number>();
  for (const [index, row] of table.rows.entries()) {
    rowNumbers.set(row.id, index + 1);
    if (
      canWrite &&
      (row.canWrite ?? (checkWrite ? checkWrite(row) : !table.accessModes))
    )
      writableRows.set(row.id, row);
  }
  return { access, canWrite, checkWrite, rowNumbers, writableRows };
}
