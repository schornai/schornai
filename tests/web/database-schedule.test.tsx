// @vitest-environment jsdom
import { client } from "./client-setup";
import { afterEach, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type {
  DatabaseColumn,
  DatabaseRow,
} from "@schornio/aibox-package-database/database/_types";
import { DatabaseSchedule } from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseSchedule";
import {
  dependencyPath,
  ganttPredecessors,
} from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/ganttDependencies";
import {
  ganttScale,
  scheduleFormat,
  scheduleRows,
} from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/scheduleRows";

const startColumn: DatabaseColumn = {
  id: "from",
  name: "From",
  type: "date",
  timeColumnId: "startTime",
};
const endColumn: DatabaseColumn = {
  id: "to",
  name: "To",
  type: "date",
  timeColumnId: "endTime",
};
const progressColumn: DatabaseColumn = {
  id: "progress",
  name: "Progress",
  type: "percent",
};
const duration: DatabaseColumn = {
  id: "length",
  name: "Length",
  type: "duration",
};
const rows: DatabaseRow[] = [
  {
    id: "overnight",
    values: {
      from: "2026-03-29",
      startTime: "23:50",
      to: "2026-03-30",
      endTime: "00:10",
      length: 1200,
      progress: 110,
    },
  },
  {
    id: "festival",
    values: {
      from: "2026-03-28",
      to: "2026-03-29",
      length: 172800,
      progress: 40,
    },
  },
  {
    id: "talk",
    values: {
      from: "2026-03-29",
      startTime: "01:30:01",
      to: "2026-03-29",
      endTime: "03:30:01",
      length: 7200,
      progress: 0,
    },
  },
  {
    id: "one day",
    values: { from: "2026-03-29", to: "2026-03-29", length: 86400 },
  },
  {
    id: "same instant",
    values: {
      from: "2026-03-29",
      startTime: "01:30:01",
      to: "2026-03-29",
      endTime: "01:30:01",
      length: 0,
    },
  },
  {
    id: "no start",
    values: { startTime: "00:00", length: 1, to: "2026-03-30" },
  },
  { id: "no end", values: { from: "2026-03-30" } },
];
const props = {
  table: {
    id: "event",
    name: "Event",
    rows,
    columns: [startColumn, endColumn, progressColumn, duration],
  },
  startColumn,
  endColumn,
  label: (row: DatabaseRow) => row.id,
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("uses inclusive date-only ends, exact paired times and durations in seconds across daylight saving", () => {
  const { scheduled, unscheduled } = scheduleRows(rows, startColumn, endColumn);
  expect(scheduleRows(rows, startColumn, duration)).toEqual({
    scheduled,
    unscheduled,
  });
  expect(
    scheduled.map(({ row, start, end }) => [row.id, (end - start) / 1000]),
  ).toEqual([
    ["festival", 172800],
    ["one day", 86400],
    ["same instant", 0],
    ["talk", 7200],
    ["overnight", 1200],
  ]);
  expect(unscheduled.map((row) => row.id)).toEqual(["no start", "no end"]);
  const format = scheduleFormat("de");
  expect(format.range(scheduled[3]!, false)).toMatch(/01:30:01.*03:30:01/);
  expect(format.range(scheduled[4]!, true)).toMatch(/29.*23:50.*30.*00:10/);
});

it("keeps invalid ranges out of the chart, including a previous day ending at the start midnight", () => {
  const invalid: DatabaseRow[] = [
    {
      id: "inverted",
      values: { from: "2026-10-28", to: "2026-10-27", length: -1 },
    },
    {
      id: "too early",
      values: {
        from: "2026-10-28",
        to: "2026-10-28",
        startTime: "12:00",
        endTime: "10:00",
        length: Number.MAX_SAFE_INTEGER,
      },
    },
  ];
  for (const end of [endColumn, duration])
    expect(scheduleRows(invalid, startColumn, end)).toEqual({
      scheduled: [],
      unscheduled: invalid,
    });
});

it("keeps the time axis bounded on long projects and shows localised dates without time shifts", () => {
  const { scheduled } = scheduleRows(
    [{ id: "long", values: { from: "1999-12-31", to: "2126-04-02" } }],
    { ...startColumn, timeColumnId: undefined },
    endColumn,
  );
  const scale = ganttScale(scheduled, 1, "de");
  expect(scale.ticks.length).toBeLessThanOrEqual(8);
  expect(scale.ticks[0]?.date).toContain("1999");
  expect(scale.ticks[0]?.time).toBeUndefined();
  expect(scale.start + scale.span).toBeGreaterThanOrEqual(scale.last);
});

it("groups the timeline by start day and keeps incomplete records discoverable", () => {
  render(<DatabaseSchedule {...props} kind="timeline" endColumn={duration} />);
  expect(screen.getAllByRole("heading")).toHaveLength(2);
  expect(
    screen
      .getAllByText(/^(festival|one day|same instant|talk|overnight)$/)
      .map((node) => node.textContent),
  ).toEqual(["festival", "one day", "same instant", "talk", "overnight"]);
  expect(screen.getByText("2 days")).toBeTruthy();
  fireEvent.click(screen.getByText(/schedule.labelUnscheduled/));
  expect(screen.getByText("no end").closest("details")?.open).toBe(true);
});

it.each(["timeline", "gantt"] as const)(
  "opens scheduled and unscheduled %s records by name without edit access",
  async (kind) => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<DatabaseSchedule {...props} kind={kind} onOpen={onOpen} />);
    screen.getByRole("button", { name: "festival" }).focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByText(/schedule.labelUnscheduled/));
    await user.click(screen.getByRole("button", { name: "no start" }));
    expect(onOpen.mock.calls).toEqual([[rows[1]], [rows[5]]]);
  },
);

it.each([true, false])(
  "opens Gantt bars and milestones without moving them (writable: %s)",
  async (writable) => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onMove = vi.fn(async () => true);
    render(
      <DatabaseSchedule
        {...props}
        kind="gantt"
        progressColumn={progressColumn}
        canMove={() => writable}
        onOpen={onOpen}
        onMove={onMove}
      />,
    );
    const bar = (name: string) =>
      within(screen.getByText(name).closest("tr")!).getByRole("button", {
        name: writable ? "views.labelOpenOrMove" : "views.labelOpen",
      });
    await user.click(bar("festival"));
    bar("same instant").focus();
    await user.keyboard(" ");
    if (writable) {
      const task = within(screen.getByText("festival").closest("tr")!);
      await user.click(
        task.getByRole("button", { name: "schedule.labelStart" }),
      );
      await user.click(task.getByRole("button", { name: "schedule.labelEnd" }));
    }
    expect(onOpen.mock.calls).toEqual([[rows[1]], [rows[4]]]);
    expect(onMove).not.toHaveBeenCalled();
  },
);

it("shows proportional Gantt bars, progress, milestones and finer time scales", () => {
  render(
    <DatabaseSchedule
      {...props}
      kind="gantt"
      progressColumn={progressColumn}
    />,
  );
  const table = screen.getByRole("table");
  const festival = screen.getByText("festival").closest("tr")!;
  expect(festival.textContent).toContain("40%");
  expect(
    Number.parseFloat(
      festival.querySelector<HTMLElement>("[data-gantt-bar]")!.style.width,
    ),
  ).toBeCloseTo(200 / 3);
  expect(
    festival.querySelector<HTMLElement>("[data-gantt-bar] > *")?.style.width,
  ).toBe("40%");
  const overnight = screen.getByText("overnight").closest("tr")!;
  expect(overnight.textContent).toContain("110%");
  expect(
    overnight.querySelector<HTMLElement>("[data-gantt-bar] > *")?.style.width,
  ).toBe("100%");
  const original = table.style.minWidth;
  const zoomIn = screen.getByRole("button", { name: "schedule.labelZoomIn" });
  const zoomOut = screen.getByRole("button", { name: "schedule.labelZoomOut" });
  fireEvent.click(zoomIn);
  expect(table.style.minWidth).not.toBe(original);
  fireEvent.click(zoomIn);
  expect(zoomIn.hasAttribute("disabled")).toBe(true);
  fireEvent.click(zoomOut);
  fireEvent.click(zoomOut);
  expect(table.style.minWidth).toBe(original);
});

const predecessorColumn: DatabaseColumn = {
  id: "after",
  name: "After",
  type: "link",
  targetTableId: props.table.id,
};

it.each([
  ["move", "2026-03-29", "2026-03-30"],
  ["start", "2026-03-29", "2026-03-29"],
  ["end", "2026-03-28", "2026-03-30"],
] as const)(
  "previews and saves the %s handle, accounting for scrolling during a drag",
  (mode, from, to) => {
    const onMove = vi.fn(async () => true);
    const onOpen = vi.fn();
    render(
      <DatabaseSchedule
        {...props}
        kind="gantt"
        canMove={() => true}
        onMove={onMove}
        onOpen={onOpen}
      />,
    );
    const item = scheduleRows(rows, startColumn, endColumn).scheduled[0]!;
    const element = screen
      .getByText("festival")
      .closest("tr")!
      .querySelector<HTMLElement>("[data-gantt-track]")!;
    const bounds = vi
      .spyOn(element, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(200, 0, 720, 20));
    const source = { data: { item, mode }, element };
    const bar = within(element).getByRole("button", {
      name: "views.labelOpenOrMove",
    });
    const position = { initial: { x: 300 }, current: { x: 300 } };
    const original = element.closest("tr")!.textContent;
    act(() => client.onDragStart({ operation: { source, position } }));
    act(() => client.onDragMove({ to: { x: 320 } }));
    expect(element.closest("tr")!.textContent).toBe(original);
    bounds.mockReturnValue(new DOMRect(-20, 0, 720, 20));
    fireEvent.scroll(element);
    expect(element.closest("tr")!.textContent).not.toBe(original);
    expect(onMove).not.toHaveBeenCalled();
    act(() =>
      client.onDragEnd({
        nativeEvent: { clientX: 320 },
        operation: { source, position },
      }),
    );
    expect(onMove).toHaveBeenCalledExactlyOnceWith(item.row, {
      ...item.row.values,
      from,
      to,
    });
    expect(item.row.values.from).toBe("2026-03-28");
    fireEvent.click(bar, { detail: 1 });
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.pointerDown(bar);
    fireEvent.click(bar, { detail: 1 });
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(item.row);
  },
);

it("cancels the preview, ignores lost access and uses the release position for quick drags", async () => {
  const onMove = vi.fn(async () => true);
  const onOpen = vi.fn();
  const chart = (writable: boolean) => (
    <DatabaseSchedule
      {...props}
      kind="gantt"
      endColumn={duration}
      canMove={() => writable}
      onMove={onMove}
      onOpen={onOpen}
    />
  );
  const { rerender } = render(chart(true));
  const item = scheduleRows(rows, startColumn, duration).scheduled[0]!;
  const element = screen
    .getByText("festival")
    .closest("tr")!
    .querySelector<HTMLElement>("[data-gantt-track]")!;
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue(
    new DOMRect(100, 0, 720, 20),
  );
  const operation = {
    source: { data: { item, mode: "start" }, element },
    position: { initial: { x: 100 }, current: { x: 78 } },
  };
  const text = () => element.closest("tr")!.textContent;
  const initial = text();
  const drag = () => {
    act(() => client.onDragStart({ operation }));
    act(() => client.onDragMove({ to: { x: 78 } }));
    expect(text()).not.toBe(initial);
  };
  drag();
  act(() => client.onDragEnd({ operation, canceled: true }));
  const bar = within(element).getByRole("button", {
    name: "views.labelOpenOrMove",
  });
  fireEvent.click(bar, { detail: 1 });
  expect(onOpen).not.toHaveBeenCalled();
  bar.focus();
  await userEvent.setup().keyboard("{Enter}");
  expect(onOpen).toHaveBeenCalledExactlyOnceWith(item.row);
  expect(text()).toBe(initial);
  drag();
  rerender(chart(false));
  expect(text()).toBe(initial);
  act(() => client.onDragEnd({ operation }));
  expect(onMove).not.toHaveBeenCalled();
  rerender(chart(true));
  act(() => client.onDragStart({ operation }));
  act(() => client.onDragEnd({ operation }));
  expect(onMove).toHaveBeenCalledExactlyOnceWith(item.row, {
    ...item.row.values,
    from: "2026-03-27",
    length: 259200,
  });
});

it("allows arrow-key edits only on writable bars and keeps milestones as points", () => {
  const onMove = vi.fn(async () => true);
  render(
    <DatabaseSchedule
      {...props}
      kind="gantt"
      canMove={(row) => row.id !== "festival"}
      onMove={onMove}
    />,
  );
  const controls = (name: string) =>
    within(screen.getByText(name).closest("tr")!);
  expect(controls("festival").queryByRole("button")).toBeNull();
  const milestone = controls("same instant").getByRole("button", {
    name: "views.labelMove",
  });
  expect(controls("same instant").getAllByRole("button")).toHaveLength(1);
  fireEvent.keyDown(milestone, { key: "ArrowRight" });
  expect(onMove).toHaveBeenLastCalledWith(
    rows[4],
    expect.objectContaining({ startTime: "01:45:01", endTime: "01:45:01" }),
  );
  const start = controls("talk").getByRole("button", {
    name: "schedule.labelStart",
  });
  start.style.direction = "rtl";
  fireEvent.keyDown(start, { key: "ArrowRight" });
  expect(onMove).toHaveBeenLastCalledWith(
    rows[2],
    expect.objectContaining({ startTime: "01:15:01", endTime: "03:30:01" }),
  );
  fireEvent.keyDown(
    controls("one day").getByRole("button", { name: "schedule.labelEnd" }),
    { key: "ArrowLeft" },
  );
  expect(onMove).toHaveBeenCalledTimes(2);
});

it("joins only scheduled, visible, distinct tasks and tolerates cycles", () => {
  const links = ["festival", "overnight", "hidden", "one day", "no start"];
  const { scheduled } = scheduleRows(
    rows.map((row, i) => ({
      ...row,
      values: { ...row.values, after: links[i] ?? null },
    })),
    startColumn,
    endColumn,
  );
  expect(
    Array.from(ganttPredecessors(scheduled, predecessorColumn), ([id, row]) => [
      id,
      row.id,
    ]),
  ).toEqual([
    ["festival", "overnight"],
    ["overnight", "festival"],
  ]);
  expect(ganttPredecessors(scheduled).size).toBe(0);
});

it("draws arrows relative to the chart, including overlapping tasks and right-to-left schedules", () => {
  const chart = { left: 100, right: 900, top: 50, bottom: 110 };
  const first = { left: 100, right: 200, top: 70, bottom: 86 };
  const last = { left: 300, right: 320, top: 140, bottom: 156 };
  expect(dependencyPath(first, last, chart, false)).toBe("M 100 28 H 208 V 88");
  expect(dependencyPath(last, first, chart, true)).toBe("M 200 98 H 92 V 38");
  const overlap = { ...last, left: 190 };
  expect(dependencyPath(first, overlap, chart, false)).toBe(
    "M 92 36 V 74 H 98 V 88",
  );
  expect(dependencyPath(overlap, first, chart, true)).toBe(
    "M 98 90 V 52 H 92 V 38",
  );
});

it("shows one predecessor on multiple tasks and removes arrows when the predecessor becomes unavailable", () => {
  const disconnect = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect = disconnect;
    },
  );
  const linked = rows.map((row) => ({
    ...row,
    values: { ...row.values, after: "festival" },
  }));
  const chart = (visible: DatabaseRow[]) => (
    <DatabaseSchedule
      {...props}
      table={{ ...props.table, rows: visible }}
      kind="gantt"
      predecessorColumn={predecessorColumn}
    />
  );
  const { container, rerender } = render(chart(linked));
  expect(container.querySelectorAll("path[marker-end]")).toHaveLength(4);
  expect(screen.getAllByTitle("schedule.labelPredecessor")).toHaveLength(4);
  expect(screen.getAllByText("festival")).toHaveLength(5);
  rerender(chart(linked.filter((row) => row.id !== "festival")));
  expect(screen.queryByText("festival")).toBeNull();
  expect(container.querySelector("path[marker-end]")).toBeNull();
  expect(disconnect).toHaveBeenCalled();
});

it("renders an empty state without dividing by zero, and renders zero-duration rows", () => {
  const { rerender } = render(
    <DatabaseSchedule
      {...props}
      table={{ ...props.table, rows: [] }}
      kind="gantt"
    />,
  );
  expect(screen.getByText("schedule.labelEmpty")).toBeTruthy();
  rerender(
    <DatabaseSchedule
      {...props}
      table={{ ...props.table, rows: [rows[4]!] }}
      kind="gantt"
    />,
  );
  expect(screen.getByText("same instant")).toBeTruthy();
  rerender(
    <DatabaseSchedule
      {...props}
      table={{ ...props.table, rows: [] }}
      kind="timeline"
    />,
  );
  expect(screen.queryByRole("table")).toBeNull();
});
