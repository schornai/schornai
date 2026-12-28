import { expect, it } from "vitest";
import type {
  DatabaseColumn,
  DatabaseRow,
} from "../packages/database/src/database/_types";
import {
  editGanttRow,
  ganttStep,
  scheduledRow,
  type GanttDragMode,
} from "../packages/database/src/database/gantt";

const start: DatabaseColumn = {
  id: "from",
  name: "From",
  type: "date",
  timeColumnId: "startTime",
};
const finish: DatabaseColumn = {
  id: "to",
  name: "To",
  type: "date",
  timeColumnId: "endTime",
};
const duration: DatabaseColumn = {
  id: "length",
  name: "Duration",
  type: "duration",
};
const day = 86_400_000;
const quarter = 900_000;
const row: DatabaseRow = {
  id: "film",
  values: {
    from: "2026-03-28",
    to: "2026-03-29",
    length: 172800,
    progress: 75,
    predecessor: "reservation",
  },
};

function task(end: DatabaseColumn, cells: DatabaseRow["values"] = {}) {
  const original = scheduledRow(
    { ...row, values: { ...row.values, ...cells } },
    start,
    end,
  )!;
  return {
    original,
    edit: (mode: GanttDragMode, delta: number) =>
      editGanttRow(original, start, end, mode, delta),
    step: (mode: GanttDragMode) => ganttStep(original, start, end, mode),
  };
}

it.each([duration, finish])(
  "moves and resizes $type tasks in whole days across daylight saving",
  (end) => {
    const { original, edit, step } = task(end);
    expect(original.allDay).toBe(true);
    expect(step("move")).toBe(day);
    expect(edit("move", day * 0.49)).toBeUndefined();
    const moved = edit("move", -day / 2)!;
    expect(moved.row.values).toEqual({
      ...row.values,
      from: "2026-03-27",
      to: end === finish ? "2026-03-28" : "2026-03-29",
    });
    expect(moved.end - moved.start).toBe(2 * day);
    const left = edit("start", -day)!;
    expect(left.end).toBe(original.end);
    expect(left.row.values.from).toBe("2026-03-27");
    expect(left.row.values[end.id]).toBe(
      end === finish ? "2026-03-29" : 259200,
    );
    const right = edit("end", day)!;
    expect(right.start).toBe(original.start);
    expect(right.row.values[end.id]).toBe(
      end === finish ? "2026-03-30" : 259200,
    );
    expect(edit("start", day * 10)!.start).toBe(original.end - day);
    expect(edit("end", -day * 10)!.end).toBe(original.start + day);
    expect(original.row).toEqual(row);
  },
);

it.each([duration, finish])(
  "keeps precise clocks and the opposite endpoint for $type tasks",
  (end) => {
    const { original, edit, step } = task(end, {
      startTime: "23:49:30",
      endTime: "00:49:30",
      length: 3600,
    });
    expect(original.allDay).toBe(false);
    expect(step("move")).toBe(quarter);
    const moved = edit("move", quarter * 0.75)!;
    expect(moved.row.values).toEqual({
      ...original.row.values,
      from: "2026-03-29",
      startTime: "00:04:30",
      endTime: end === finish ? "01:04:30" : "00:49:30",
    });
    expect(moved.end - moved.start).toBe(4 * quarter);
    const earlier = edit("start", -quarter)!;
    expect(earlier.row.values.startTime).toBe("23:34:30");
    expect(earlier.end).toBe(original.end);
    const later = edit("end", 2 * quarter)!;
    expect(later.start).toBe(original.start);
    expect(later.row.values[end === finish ? "endTime" : "length"]).toBe(
      end === finish ? "01:19:30" : 5400,
    );
    expect(edit("start", day)!.start).toBe(original.end - quarter);
    expect(edit("end", -day)!.end).toBe(original.start + quarter);
  },
);

it("keeps inclusive end dates and optional clocks when only one endpoint has a time", () => {
  const timedStart = task(finish, { startTime: "22:30" });
  expect(timedStart.step("move")).toBe(day);
  expect(timedStart.step("start")).toBe(quarter);
  expect(timedStart.step("end")).toBe(day);
  expect(timedStart.edit("end", -day * 2)!.row.values.to).toBe("2026-03-28");
  expect(timedStart.edit("move", day)!.row.values).toEqual({
    ...row.values,
    from: "2026-03-29",
    startTime: "22:30",
    to: "2026-03-30",
  });
  const timedEnd = task(finish, { endTime: "00:10" });
  expect(timedEnd.step("end")).toBe(quarter);
  expect(timedEnd.step("start")).toBe(day);
  expect(timedEnd.edit("end", -quarter)!.row.values).toMatchObject({
    to: "2026-03-28",
    endTime: "23:55",
  });
});

it("allows a sub-day finish on a duration even when the start date has no clock", () => {
  const { step, edit } = task(duration, { length: 600 });
  expect(step("move")).toBe(day);
  expect(step("end")).toBe(quarter);
  expect(edit("end", -quarter)).toBeUndefined();
  expect(edit("end", quarter)!.row.values.length).toBe(1500);
  expect(edit("start", -day)!.row.values.length).toBe(87000);
});

it("keeps the fixed endpoint to the second when clamping a resize", () => {
  const { original, edit } = task(duration, {
    startTime: "23:58",
    length: 1805,
  });
  const clamped = edit("start", day)!;
  expect(clamped.row.values).toMatchObject({
    from: "2026-03-29",
    startTime: "00:13:05",
    length: 900,
  });
  expect(clamped.end).toBe(original.end);
});

it.each([duration, finish])(
  "moves a $type milestone without giving it a duration",
  (end) => {
    const { edit } = task(end, {
      to: row.values.from!,
      startTime: "16:30",
      endTime: "16:30",
      length: 0,
    });
    const moved = edit("move", -quarter)!;
    expect(moved.row.values.startTime).toBe("16:15");
    expect(moved.start).toBe(moved.end);
    expect(edit("end", quarter)).toBeUndefined();
  },
);

it("rejects incomplete, impossible and out-of-range values", () => {
  for (const length of [null, -1, 0.5, Number.MAX_SAFE_INTEGER]) {
    expect(
      scheduledRow(
        { id: "bad", values: { from: "2026-03-29", length } },
        start,
        duration,
      ),
    ).toBeUndefined();
  }
  expect(
    scheduledRow({ id: "bad", values: { length: 3600 } }, start, duration),
  ).toBeUndefined();
  expect(task(finish, { from: "2026-03-30" }).original).toBeUndefined();
  expect(
    task(finish, { from: "0000-01-01" }).edit("start", -day),
  ).toBeUndefined();
  expect(task(finish, { to: "9999-12-31" }).edit("end", day)).toBeUndefined();
  expect(task(duration).edit("end", Infinity)).toBeUndefined();
});
