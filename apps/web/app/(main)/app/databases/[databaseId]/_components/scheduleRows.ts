import type {
  DatabaseColumn,
  DatabaseRow,
} from "@schornio/aibox-package-database/database/_types";
import {
  type ScheduledRow,
  scheduledRow,
} from "@schornio/aibox-package-database/database/gantt";

export type { ScheduledRow };

const day = 86_400_000;

export function scheduleRows(
  rows: DatabaseRow[],
  startColumn: DatabaseColumn,
  endColumn: DatabaseColumn,
) {
  const scheduled: ScheduledRow[] = [];
  const unscheduled: DatabaseRow[] = [];
  for (const row of rows) {
    const item = scheduledRow(row, startColumn, endColumn);
    if (item) scheduled.push(item);
    else unscheduled.push(row);
  }
  scheduled.sort((a, b) => a.start - b.start || a.end - b.end);
  return { scheduled, unscheduled };
}

export function scheduleFormat(locale: string) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
  const date = format({ dateStyle: "medium" });
  const heading = format({ dateStyle: "full" });
  const minutes = format({ timeStyle: "short" });
  const seconds = format({ timeStyle: "medium" });
  function range({ start, end, allDay }: ScheduledRow, includeDate: boolean) {
    if (allDay) return date.formatRange(start, end - day);
    const time = start % 60000 || end % 60000 ? seconds : minutes;
    const sameDay = Math.floor(start / day) === Math.floor(end / day);
    if (!sameDay)
      return `${date.format(start)}, ${time.format(start)} – ${date.format(end)}, ${time.format(end)}`;
    const times = time.formatRange(start, end);
    return includeDate ? `${date.format(start)}, ${times}` : times;
  }
  const length = new Intl.NumberFormat(locale, { style: "unit", unit: "day" });
  return {
    date,
    days: (row: ScheduledRow) => length.format((row.end - row.start) / day),
    heading,
    range,
  };
}

// Keep the number of grid lines bounded even for dates many years apart.
// Use hours for short schedules and whole days for longer periods.
export function ganttScale(rows: ScheduledRow[], zoom: number, locale: string) {
  const start = Math.floor(rows[0]!.start / day) * day;
  const last = rows.reduce(
    (max, row) => Math.max(max, row.end, row.start + 1),
    start,
  );
  const days = Math.ceil((last - start) / day);
  const slots = 8 * zoom;
  const perDay = [24, 12, 8, 6, 4, 3, 2].find(
    (divisor) => divisor * days <= slots,
  );
  const step = perDay ? day / perDay : day * Math.ceil(days / slots);
  const count = Math.ceil((days * day) / step);
  const span = count * step;
  const tick = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    ...(days > 365 ? { year: "numeric" } : {}),
  });
  const time = new Intl.DateTimeFormat(locale, {
    timeStyle: "short",
    timeZone: "UTC",
  });
  return {
    last,
    span,
    start,
    ticks: Array.from({ length: count }, (_, i) => {
      const at = start + i * step;
      return { at, date: tick.format(at), time: perDay && time.format(at) };
    }),
  };
}
