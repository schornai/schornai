// @vitest-environment jsdom
import { client } from "./client-setup";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
  client.onDragStart({ operation: { source: { id } } });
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

it("opens the selected entry in all periods, including read-only rows", async () => {
  const onOpen = vi.fn();
  const user = userEvent.setup();
  render(<DatabaseCalendar {...props} onOpen={onOpen} />);
  await user.click(screen.getByText("evening"));
  tab("week");
  const readOnly = screen.getByRole("button", { name: "views.labelOpen" });
  readOnly.focus();
  await user.keyboard("{Enter}");
  tab("day");
  const allDayButton = screen.getByText("dayOnly").closest("button")!;
  allDayButton.focus();
  await user.keyboard(" ");
  tab("year");
  await user.click(screen.getByText("evening"));
  expect(onOpen.mock.calls).toEqual([
    [evening],
    [showings.rows[2]],
    [allDay],
    [evening],
  ]);
  expect(props.onMove).not.toHaveBeenCalled();
});

it("keeps the card closed when dropping or cancelling and allows subsequent activation", async () => {
  const onOpen = vi.fn();
  const user = userEvent.setup();
  render(<DatabaseCalendar {...props} onOpen={onOpen} />);
  const button = screen.getByText("evening").closest("button")!;
  button.addEventListener("click", (event) => event.preventDefault(), {
    once: true,
  });
  await user.click(button);
  drag("evening", "2026-03-31");
  fireEvent.click(button, { detail: 1 });
  expect(props.onMove).toHaveBeenCalledWith(evening, { day: "2026-03-31" });
  const operation = {
    source: { id: "evening" },
    target: { data: { day: "2026-04-02" } },
  };
  fireEvent.pointerDown(button);
  client.onDragStart({ operation });
  client.onDragEnd({ canceled: true, operation });
  fireEvent.click(button, { detail: 1 });
  expect(onOpen).not.toHaveBeenCalled();
  expect(props.onMove).toHaveBeenCalledTimes(1);
  button.focus();
  await user.keyboard("{Enter}");
  await user.click(button);
  expect(onOpen.mock.calls).toEqual([[evening], [evening]]);
});

it("offers unscheduled rows and omits the clock for plain dates", () => {
  const draft = { id: "draft", values: {} };
  const table = { ...showings, rows: [draft] };
  const onOpen = vi.fn();
  render(
    <DatabaseCalendar
      {...props}
      initialDate={undefined}
      table={table}
      onOpen={onOpen}
      dateColumn={{ ...dateColumn, timeColumnId: undefined }}
    />,
  );
  tab("day");
  expect(screen.queryByText("calendar.labelAllDay")).toBeNull();
  click("calendar.labelUndated");
  click("draft");
  expect(onOpen).toHaveBeenCalledWith(draft);
  drag("draft", "2026-04-02");
  expect(props.onMove).toHaveBeenCalledWith(draft, { day: "2026-04-02" });
});

it("ignores duplicate moves while a save is pending", () => {
  render(<DatabaseCalendar {...props} isPending />);
  drag("dayOnly", "2026-05-01");
  expect(props.onMove).not.toHaveBeenCalled();
});
