import type {
  DatabaseColumn,
  DatabaseRow,
} from "@schornio/aibox-package-database/database/_types";

export type CalendarPeriod = "day" | "week" | "month" | "year";

// Table dates and times are wall-clock values. Use UTC throughout the arithmetic
// so daylight saving transitions cannot skip a day or shift a stored hour.
const iso = (date: Date) => date.toISOString().split("T")[0]!;

export function localToday() {
  const now = new Date();
  now.setUTCMinutes(now.getUTCMinutes() - now.getTimezoneOffset());
  return iso(now);
}

function addDays(day: string, count: number) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return iso(date);
}

function addMonths(day: string, count: number) {
  const date = new Date(day);
  const target = date.getUTCMonth() + count;
  const last = new Date(day);
  last.setUTCMonth(target + 1, 0);
  date.setUTCMonth(target, Math.min(date.getUTCDate(), last.getUTCDate()));
  return iso(date);
}

export function adjacentPeriod(
  day: string,
  period: CalendarPeriod,
  step: number,
) {
  const next =
    period === "day" || period === "week"
      ? addDays(day, step * (period === "day" ? 1 : 7))
      : addMonths(day, step * (period === "month" ? 1 : 12));
  // The table schema only accepts four-digit years.
  return next.length === 10 ? next : undefined;
}

const mondayOffset = (day: string) => (new Date(day).getUTCDay() + 6) % 7;

export function weekDays(day: string) {
  const offset = mondayOffset(day);
  return Array.from({ length: 7 }, (_, index) => addDays(day, index - offset));
}

export function monthDays(month: string) {
  const first = month + "-01";
  const offset = mondayOffset(first);
  const end = new Date(first);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const length = Math.ceil((end.getUTCDate() + offset) / 7) * 7;
  return Array.from({ length }, (_, index) => addDays(first, index - offset));
}

export function calendarEntries(
  tableRows: DatabaseRow[],
  column: DatabaseColumn,
) {
  const timeId = column.timeColumnId;
  function clock(row: DatabaseRow) {
    const value = timeId && row.values[timeId];
    return typeof value === "string" ? value : "";
  }
  function entryDate(row: DatabaseRow) {
    const date = row.values[column.id];
    return typeof date === "string" ? date : "";
  }
  const byDay = Map.groupBy(tableRows, entryDate);
  for (const rows of byDay.values()) {
    rows.sort((a, b) => clock(a).localeCompare(clock(b)));
  }

  function move(row: DatabaseRow, day: string, time = clock(row)) {
    const values: DatabaseRow["values"] = { [column.id]: day };
    if (timeId && time !== clock(row)) values[timeId] = time || null;
    else if (row.values[column.id] === day) return;
    return values;
  }

  // A date-only drop preserves the clock. An explicit all-day drop clears
  // it. Changing the hour keeps minutes and seconds, including at midnight.
  function drop(row: DatabaseRow, day: string, hour?: number | null) {
    if (hour === undefined) return move(row, day);
    const time =
      hour === null
        ? ""
        : String(hour).padStart(2, "0") + (clock(row).slice(2) || ":00");
    return move(row, day, time);
  }

  function initialDay(today: string) {
    let candidate = today;
    let distance = Infinity;
    for (const day of byDay.keys()) {
      if (!day) continue;
      if (day.slice(0, 7) === today.slice(0, 7)) return today;
      const gap = Math.abs(Date.parse(day) - Date.parse(today));
      if (gap < distance) {
        candidate = day;
        distance = gap;
      }
    }
    return candidate;
  }

  return { byDay, clock, drop, entryDate, initialDay, move };
}
