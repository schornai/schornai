import type { DatabaseColumn, DatabaseRow } from "./_types.ts";

const day = 86_400_000;
const quarterHour = 15 * 60_000;

export type ScheduledRow = {
  row: DatabaseRow;
  start: number;
  end: number;
  allDay: boolean;
};
export type GanttDragMode = "move" | "start" | "end";

function clock(row: DatabaseRow, column: DatabaseColumn) {
  const time = column.timeColumnId && row.values[column.timeColumnId];
  return typeof time === "string" ? time : undefined;
}

// Treat wall-clock dates and times as UTC for arithmetic. A daylight saving
// transition must never move a task to a different hour.
function dateTime(row: DatabaseRow, column: DatabaseColumn) {
  const date = row.values[column.id];
  return typeof date === "string"
    ? Date.parse(`${date}T${clock(row, column) ?? "00:00"}Z`)
    : NaN;
}

/** Both the chart and the reviewed write use a half-open interval. */
export function scheduledRow(
  row: DatabaseRow,
  startColumn: DatabaseColumn,
  endColumn: DatabaseColumn,
): ScheduledRow | undefined {
  const start = dateTime(row, startColumn);
  const timed = !!clock(row, startColumn);
  let end: number;
  let allDay: boolean;
  if (endColumn.type === "duration") {
    const seconds = row.values[endColumn.id];
    if (typeof seconds !== "number" || !Number.isSafeInteger(seconds)) return;
    // A valid duration in seconds can still exceed the browser date range.
    end = new Date(start + seconds * 1000).getTime();
    allDay = !timed && end > start && (end - start) % day === 0;
  } else {
    const endTimed = !!clock(row, endColumn);
    // A date without a linked time includes the entire last day. A
    // previous-day end must not turn into a milestone at midnight.
    end = dateTime(row, endColumn) + (endTimed ? 0 : day);
    if (!endTimed && end === start) return;
    allDay = !timed && !endTimed;
  }
  return end >= start ? { allDay, end, row, start } : undefined;
}

/** Only the endpoints being moved constrain the step. Never invent clock
 * values for date-only cells or silently drop a clock when moving a range. */
export function ganttStep(
  item: ScheduledRow,
  startColumn: DatabaseColumn,
  endColumn: DatabaseColumn,
  mode: GanttDragMode,
) {
  if (
    item.allDay ||
    (mode !== "end" && !clock(item.row, startColumn)) ||
    (mode !== "start" &&
      endColumn.type === "date" &&
      !clock(item.row, endColumn))
  )
    return day;
  return quarterHour;
}

export function editGanttRow(
  item: ScheduledRow,
  startColumn: DatabaseColumn,
  endColumn: DatabaseColumn,
  mode: GanttDragMode,
  deltaMs: number,
): ScheduledRow | undefined {
  if (!Number.isFinite(deltaMs)) return;
  const step = ganttStep(item, startColumn, endColumn, mode);
  // Snap the distance, so e.g. 09:07:45 moves to 09:22:45.
  let delta = Math.sign(deltaMs) * Math.round(Math.abs(deltaMs) / step) * step;
  const length = item.end - item.start;
  if (mode !== "move") {
    if (!length) return;
    const minimum = item.allDay ? day : quarterHour;
    const shrink = Math.max(0, length - minimum);
    // Mixed date/time ranges must still land on a day boundary when
    // resizing the date-only end.
    const limit = step === day ? Math.floor(shrink / day) * day : shrink;
    delta = mode === "start" ? Math.min(delta, limit) : Math.max(delta, -limit);
  }
  if (!delta) return;

  const values = { ...item.row.values };
  function writeDate(column: DatabaseColumn, at: number) {
    const time = clock(item.row, column);
    const date = new Date(at - (column === endColumn && !time ? day : 0));
    const year = date.getUTCFullYear();
    if (!(year >= 0 && year <= 9999)) return false;
    const iso = date.toISOString();
    values[column.id] = iso.slice(0, 10);
    if (column.timeColumnId && time) {
      const seconds = time.length === 8 || date.getUTCSeconds() !== 0;
      values[column.timeColumnId] = iso.slice(11, seconds ? 19 : 16);
    }
    return true;
  }

  const start = item.start + (mode === "end" ? 0 : delta);
  const end = item.end + (mode === "start" ? 0 : delta);
  if (mode !== "end" && !writeDate(startColumn, start)) return;
  if (endColumn.type === "duration") {
    if (mode !== "move") values[endColumn.id] = (end - start) / 1000;
  } else if (mode !== "start" && !writeDate(endColumn, end)) return;
  return scheduledRow({ ...item.row, values }, startColumn, endColumn);
}
