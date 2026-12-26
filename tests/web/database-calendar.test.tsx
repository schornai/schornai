// @vitest-environment jsdom
import { client } from "./client-setup";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { DatabaseCalendar } from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseCalendar";
import {
  adjacentPeriod,
  calendarEntries,
  monthDays,
  weekDays,
} from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/calendarDates";
import { showings } from "../../apps/web/stories/(main)/app/databases/[databaseId]/fixtures";

const dateColumn = showings.columns[1]!;
const [evening, allDay] = showings.rows;
const props = {
  table: showings,
  dateColumn,
  initialDate: "2026-03-30",
  label: ({ id }: { id: string }) => id,
  canMove: ({ id }: { id: string }) => id !== "midnight",
  onMove: vi.fn(async () => true),
};

const click = (name: string) => fireEvent.click(screen.getByText(name));
function tab(name: string) {
  fireEvent.click(screen.getByRole("tab", { name: "calendar." + name }));
}
function drag(id: string, day: string, hour?: number | null) {
  client.onDragEnd({
    operation: { source: { id }, target: { data: { day, hour } } },
  });
}
afterEach(() => {
  cleanup();
  props.onMove.mockClear();
});

it("uses whole Monday weeks, preserves dates across DST and clamps leap days and month ends", () => {
  expect(weekDays("2026-01-01")).toEqual([
    "2025-12-29",
    "2025-12-30",
    "2025-12-31",
    "2026-01-01",
    "2026-01-02",
    "2026-01-03",
    "2026-01-04",
  ]);
  expect(monthDays("2024-02")).toContain("2024-02-29");
  expect(monthDays("2026-03")).toHaveLength(42);
  expect(adjacentPeriod("2026-03-29", "day", 1)).toBe("2026-03-30");
  expect(adjacentPeriod("2026-03-31", "month", -1)).toBe("2026-02-28");
  expect(adjacentPeriod("2024-02-29", "year", 1)).toBe("2025-02-28");
  expect(adjacentPeriod("2026-01-01", "week", -1)).toBe("2025-12-25");
  expect(adjacentPeriod("9999-12-31", "day", 1)).toBeUndefined();
  expect(adjacentPeriod("0000-01-01", "year", -1)).toBeUndefined();
});

it("opens the nearest populated month when this month has no entries and lists untimed entries first", () => {
  const entries = calendarEntries(
    [{ id: "draft", values: {} }, ...showings.rows],
    dateColumn,
  );
  expect(entries.initialDay("2026-01-02")).toBe("2026-03-30");
  expect(entries.initialDay("2026-04-04")).toBe("2026-03-31");
  expect(entries.byDay.get("2026-03-30")).toEqual([allDay, evening]);
  expect(entries.byDay.get("")?.[0]?.id).toBe("draft");
  expect(
    entries.drop({ id: "x", values: { time: "23:20:30" } }, "2026-01-01", 0),
  ).toEqual({ day: "2026-01-01", time: "00:20:30" });
});

it("navigates months, weeks and days including dates in adjacent months", () => {
  render(<DatabaseCalendar {...props} />);
  expect(screen.getByRole("heading").textContent).toBe("March 2026");
  fireEvent.click(screen.getByLabelText("calendar.labelNext"));
  expect(screen.getByRole("heading").textContent).toBe("April 2026");
  fireEvent.click(screen.getByLabelText("calendar.labelPrevious"));
  tab("week");
  expect(screen.getByText("calendar.labelAllDay")).toBeTruthy();
  expect(screen.getByText("midnight")).toBeTruthy();
  click("Tue 31");
  expect(screen.queryByText("evening")).toBeNull();
  click("calendar.labelToday");
  expect(screen.queryByText("midnight")).toBeNull();
  tab("month");
  fireEvent.click(
    screen.getByRole("button", { name: "Tuesday, March 31, 2026" }),
  );
  expect(screen.getByText("midnight")).toBeTruthy();
});

it("drills into days and months in the year and month overviews", () => {
  const extra = ["extra", "last"].map((id) => ({
    id,
    values: { day: "2026-03-30" },
  }));
  render(
    <DatabaseCalendar
      {...props}
      table={{ ...showings, rows: [...showings.rows, ...extra] }}
    />,
  );
  expect(screen.queryByText("evening")).toBeNull();
  click("calendar.labelMore");
  expect(screen.getByText("evening")).toBeTruthy();
  tab("year");
  expect(screen.getByText("December")).toBeTruthy();
  click("calendar.labelMore");
  expect(screen.getByRole("heading").textContent).toBe("March 2026");
  tab("year");
  click("February");
  expect(screen.getByRole("heading").textContent).toBe("February 2026");
});

it("moves wall-clock entries and all-day dates, ignores unchanged and forbidden drops", () => {
  render(<DatabaseCalendar {...props} />);
  drag("evening", "2026-03-30");
  drag("midnight", "2026-03-30");
  client.onDragEnd({ canceled: true, operation: {} });
  client.onDragEnd({ operation: {} });
  expect(props.onMove).not.toHaveBeenCalled();
  drag("evening", "2026-03-31");
  expect(props.onMove).toHaveBeenLastCalledWith(evening, { day: "2026-03-31" });
  drag("evening", "2026-03-30", 9);
  expect(props.onMove).toHaveBeenLastCalledWith(evening, {
    day: "2026-03-30",
    time: "09:30",
  });
  drag("evening", "2026-03-31", null);
  expect(props.onMove).toHaveBeenLastCalledWith(evening, {
    day: "2026-03-31",
    time: null,
  });
  drag("dayOnly", "2026-04-01", 0);
  expect(props.onMove).toHaveBeenLastCalledWith(allDay, {
    day: "2026-04-01",
    time: "00:00",
  });
});

it("keeps a failed move open and navigates to the new date after success", async () => {
  const view = render(<DatabaseCalendar {...props} />);
  click("evening");
  const input = screen.getByLabelText<HTMLInputElement>("Beginn");
  fireEvent.change(input, { target: { value: "2026-07-01" } });
  fireEvent.change(screen.getByLabelText("types.time"), {
    target: { value: "16:25:17" },
  });
  props.onMove.mockResolvedValueOnce(false);
  click("calendar.labelMove");
  expect(props.onMove).toHaveBeenCalledWith(evening, {
    day: "2026-07-01",
    time: "16:25:17",
  });
  view.rerender(<DatabaseCalendar {...props} hasErrored />);
  expect(screen.getByText("errorCell")).toBeTruthy();
  expect(input.value).toBe("2026-07-01");
  click("calendar.labelMove");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByRole("heading").textContent).toBe("July 2026");
});

it("offers unscheduled rows and omits the clock for plain dates", () => {
  const draft = { id: "draft", values: {} };
  const table = { ...showings, rows: [draft] };
  render(
    <DatabaseCalendar
      {...props}
      initialDate={undefined}
      table={table}
      dateColumn={{ ...dateColumn, timeColumnId: undefined }}
    />,
  );
  tab("day");
  expect(screen.queryByText("calendar.labelAllDay")).toBeNull();
  click("calendar.labelUndated");
  click("draft");
  expect(screen.queryByLabelText("types.time")).toBeNull();
  click("labelCancel");
  drag("draft", "2026-04-02");
  expect(props.onMove).toHaveBeenCalledWith(draft, { day: "2026-04-02" });
});

it("ignores duplicate moves and discards a draft when the row disappears", () => {
  const view = render(<DatabaseCalendar {...props} />);
  click("evening");
  click("calendar.labelMove");
  expect(screen.queryByRole("dialog")).toBeNull();
  click("dayOnly");
  view.rerender(<DatabaseCalendar {...props} isPending />);
  drag("dayOnly", "2026-05-01");
  expect(screen.getByLabelText<HTMLInputElement>("Beginn").disabled).toBe(true);
  view.rerender(
    <DatabaseCalendar {...props} table={{ ...showings, rows: [] }} />,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(props.onMove).not.toHaveBeenCalled();
});
