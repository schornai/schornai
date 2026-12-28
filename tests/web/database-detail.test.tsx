// @vitest-environment jsdom
import { client } from "./client-setup";
import {
  rooms,
  latestRoom,
  initialRevision,
  changedRevision,
  newAccess,
} from "./database-revision-room";
import { beforeEach, afterEach, describe, vi, it, expect } from "vitest";
import {
  act,
  render,
  screen,
  cleanup,
  fireEvent,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SidebarProvider } from "@schornio/aibox-package-ui/components/sidebar";
import type {
  DatabaseTable,
  DatabaseColumn,
  CellValue,
} from "@schornio/aibox-package-database/database/_types";
import {
  tableDisplay,
  columnLayout,
  linkOptions,
} from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/tableDisplay";
import { DatabaseColumnEditor } from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseColumnEditor";
import { DatabaseCellEditor } from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseCellEditor";
import { deleteColumn } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/deleteColumn";
import { deleteRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/deleteRow";
import { saveDatabaseView } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/saveDatabaseView";
import { deleteDatabaseView } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/deleteDatabaseView";
import { addTable } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/addTable";
import { setTableRowAccess } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/setTableRowAccess";
import { addRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/addRow";
import { lockRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/lockRow";
import { updateRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/updateRow";
import {
  films,
  planning,
  planningDatabase,
  reviews,
  showings,
  journal,
  personalNotes,
  teamNotes,
  editor,
} from "../../apps/web/stories/(main)/app/databases/[databaseId]/fixtures";

vi.mock("@/lib/RealtimeRoom", async () => ({
  RealtimeRoom: (await import("./database-revision-room")).TestRevisionRoom,
}));
vi.doUnmock("@schornio/aibox-package-ui/components/markdown-prose");
vi.doUnmock("@schornio/aibox-package-ui/components/markdown");
const { DatabaseGrid } =
  await import("../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseGrid");
const { DatabaseView } =
  await import("../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseView");
vi.mock("../../apps/web/app/_models/getDatabaseContext", () => ({
  getDatabaseContext: vi.fn(),
}));
const grid = {
  database: journal,
  userId: "max",
  table: films,
  canWrite: true,
  canConfigure: true,
};
const openColumn = (column?: DatabaseColumn) => {
  const onClose = vi.fn();
  const onRemove = vi.fn();
  render(
    <DatabaseColumnEditor
      {...grid}
      column={column}
      onClose={onClose}
      onRemove={onRemove}
    />,
  );
  return { onClose, onRemove };
};
function openCell(
  type: DatabaseColumn["type"],
  value: CellValue = null,
  options?: Partial<DatabaseColumn>,
) {
  const onClose = vi.fn();
  const column = { id: "test", name: "Test", type, ...options };
  const result = render(
    <DatabaseCellEditor
      {...editor}
      value={value}
      column={column}
      onClose={onClose}
    />,
  );
  return { ...result, onClose };
}
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
  client.execute.mockReset();
  client.params = new URLSearchParams();
  client.actionErrored = false;
  client.validationErrors = undefined;
  client.refresh.mockClear();
  client.push.mockClear();
  client.pending = false;
});
afterEach(() => {
  cleanup();
  rooms.clear();
  vi.useRealTimers();
});

it("renders Markdown formatting in cells without requesting images", () => {
  const review =
    "**Critique** ![Poster](https://external.example/poster.png)\n\n> ![Photo](//external.example/photo)\n\n![Cover][id]\n\n[id]: https://external.example/cover";
  const table = { ...reviews, rows: [{ id: "review", values: { review } }] };
  const { container } = render(<DatabaseGrid {...grid} table={table} />);
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector("strong")?.textContent).toBe("Critique");
  expect(container.textContent).toContain("Poster");
  expect(container.textContent).toContain("Cover");
  expect(container.textContent).not.toContain("Not implemented");
  expect(container.querySelector("blockquote")?.textContent).toContain("Photo");
});
it("localizes numeric previews with half-up rounding, SI suffixes, percentages and currency", () => {
  const table: DatabaseTable = {
    ...films,
    columns: [
      { type: "number", id: "n", name: "n", scale: 3, fixedDecimals: 2 },
      { type: "currency", id: "c", name: "c", fixedDecimals: 2 },
      { type: "percent", id: "p", name: "p", fixedDecimals: 1 },
      { type: "number", id: "a", name: "a", scale: 6 },
      { type: "number", id: "b", name: "b", scale: 9 },
    ],
  };
  const row = {
    id: "preview",
    values: { n: -1005, c: 1025.325, p: 12.25, a: 1000000, b: 1250000000 },
  };
  const { preview } = tableDisplay(table, [], "de-DE", ["Nein", "Ja"]);
  expect(preview("n", row)).toBe("-1,01k");
  expect(preview("c", row)).toMatch(/^1\.025,33\s€$/);
  expect(preview("p", row)).toMatch(/^12,3\s%$/);
  expect(preview("a", row)).toBe("1M");
  expect(preview("b", row)).toBe("1,25G");
  expect(
    tableDisplay(table, [], "en-US", ["No", "Yes"]).preview("c", row),
  ).toBe("€1,025.33");
  expect(row.values.n).toBe(-1005);
});

it("hides thousands separators per column while preserving decimals, units and numeric order", () => {
  const table: DatabaseTable = {
    ...films,
    columns: [
      { id: "year", name: "Jahr", type: "number", useGrouping: false },
      { id: "total", name: "Summe", type: "number" },
      {
        id: "price",
        name: "Preis",
        type: "currency",
        fixedDecimals: 2,
        useGrouping: false,
      },
      { id: "rate", name: "Anteil", type: "percent", useGrouping: false },
      {
        id: "scaled",
        name: "Menge",
        type: "number",
        scale: 3,
        useGrouping: false,
      },
    ],
  };
  const row = {
    id: "example",
    values: {
      year: 2025,
      total: 2025,
      price: 12345.6,
      rate: 1234.5,
      scaled: 2025500,
    },
  };
  const de = tableDisplay(table, [], "de-DE", ["Nein", "Ja"]);
  expect(de.preview("year", row)).toBe("2025");
  expect(de.preview("total", row)).toBe("2.025");
  expect(de.preview("price", row)).toMatch(/^12345,60\s€$/);
  expect(de.preview("rate", row)).toMatch(/^1234,5\s%$/);
  expect(de.preview("scaled", row)).toBe("2025,5k");
  expect(
    de.functions.sort!("year", row, { id: "other", values: { year: 999 } }),
  ).toBeGreaterThan(0);
  const en = tableDisplay(table, [], "en-US", ["No", "Yes"]);
  expect(en.preview("year", row)).toBe("2025");
  expect(en.preview("total", row)).toBe("2,025");
  expect(en.preview("price", row)).toBe("€12345.60");
});

it("renders dates without timezone shifts, links, durations and multi-value groups", () => {
  const table: DatabaseTable = {
    ...reviews,
    columns: [
      ...reviews.columns,
      { type: "time", id: "at", name: "at" },
      { type: "duration", id: "d", name: "d" },
    ],
  };
  const row = {
    ...reviews.rows[0]!,
    values: { ...reviews.rows[0]!.values, at: "17:06", d: 3661 },
  };
  const display = tableDisplay(table, journal.tables, "en-US", ["No", "Yes"]);
  expect(display.preview("film", row)).toBe("Die Reise zum Mond");
  expect(display.preview("date", row)).toBe("Mar 30, 2026");
  expect(display.preview("at", row)).toMatch(/5:06:00\sPM/);
  expect(display.preview("d", row)).toBe("1 hr 1 min 1 sec");
  expect(display.preview("d", { ...row, values: { d: 0 } })).toBe("0 sec");
  expect(
    display.functions.sort!("date", row, {
      ...row,
      values: { date: "2025-12-30" },
    }),
  ).toBeGreaterThan(0);
  const filmsDisplay = tableDisplay(films, [], "de", ["Nein", "Ja"]);
  expect(filmsDisplay.functions.group!("genre", films.rows[0]!)).toEqual(
    new Set(["Science-Fiction", "Abenteuer"]),
  );
  expect(filmsDisplay.preview("seen", films.rows[2]!)).toBe("Nein");
  expect(
    filmsDisplay.functions.sort!("year", films.rows[0]!, films.rows[1]!),
  ).toBeLessThan(0);
  expect(
    filmsDisplay.functions.sort!("title", films.rows[0]!, films.rows[1]!),
  ).toBeLessThan(0);
  expect(linkOptions(undefined, "en", ["No", "Yes"])).toEqual([]);
  expect(
    linkOptions(
      {
        ...films,
        rows: [films.rows[0]!, { ...films.rows[0]!, id: "copy" }],
      },
      "en",
      ["No", "Yes"],
    ).map((item) => item.label),
  ).toEqual([
    `Die Reise zum Mond · ${films.rows[0]!.id.slice(0, 8)}`,
    "Die Reise zum Mond · copy",
  ]);
  expect(
    linkOptions({ ...films, columns: [], rows: [films.rows[0]!] }, "en", [
      "No",
      "Yes",
    ]),
  ).toEqual([{ value: films.rows[0]!.id, label: films.rows[0]!.id }]);
});

it("keeps daily groups and sorts linked dates by day, then time, including midnight and seconds", () => {
  const { preview, functions } = tableDisplay(
    showings,
    journal.tables,
    "de-DE",
    ["Nein", "Ja"],
  );
  const date = { id: "one", values: { day: "2026-03-30" } };
  const midnight = { ...date, values: { ...date.values, time: "00:00" } };
  const precise = { ...date, values: { ...date.values, time: "00:00:15" } };
  const onlyTime = { ...date, values: { time: "19:30" } };
  expect(preview("day", date)).toBe("30.03.2026");
  expect(preview("day", midnight)).toBe("30.03.2026 · 00:00");
  expect(preview("day", precise)).toBe("30.03.2026 · 00:00:15");
  expect(preview("day", onlyTime)).toBe("19:30");
  expect(functions.group!("day", precise)).toBe(functions.group!("day", date));
  expect(functions.sort!("day", date, midnight)).toBeLessThan(0);
  expect(functions.sort!("day", midnight, precise)).toBeLessThan(0);
  expect(
    functions.sort!("day", midnight, {
      ...precise,
      values: { ...date.values, time: "00:00:00" },
    }),
  ).toBe(0);
  expect(
    functions.sort!("day", showings.rows[0]!, showings.rows[2]!),
  ).toBeLessThan(0);
});

it("opens the combined cell with both current values from one lock and saves the pair together", async () => {
  const target = {
    databaseId: journal.id,
    tableId: showings.id,
    rowId: "evening",
  };
  const input = { ...target, columnId: "day", timeColumnId: "time" };
  render(<DatabaseGrid {...grid} table={showings} />);
  expect(screen.queryByRole("columnheader", { name: "Uhrzeit" })).toBeNull();
  fireEvent.click(
    within(screen.getByText(/Mar 30, 2026 · 7:30/).closest("td")!).getByRole(
      "button",
    ),
  );
  expect(client.execute).toHaveBeenCalledExactlyOnceWith(input);
  act(() =>
    client.actionOptionsByAction.get(lockRow).onSuccess({
      input,
      data: { lockToken: "token", value: "2026-04-04", timeValue: "22:15" },
    }),
  );
  expect(await screen.findByDisplayValue("22:15")).toBeTruthy();
  fireEvent.change(screen.getByDisplayValue("2026-04-04"), {
    target: { value: "2026-04-05" },
  });
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith({
    ...target,
    lockToken: "token",
    values: { day: "2026-04-05", time: "22:15" },
  });
});

it("splits a pair in personal preferences and keeps a shared editor even if its date is hidden", async () => {
  const user = userEvent.setup();
  render(<DatabaseGrid {...grid} table={showings} />);
  await user.click(screen.getByText("labelView"));
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.queryByRole("switch", { name: "Uhrzeit" })).toBeNull();
  await user.click(dialog.getByRole("switch", { name: "labelSeparateTime" }));
  await user.click(dialog.getByRole("switch", { name: "Beginn" }));
  await user.click(dialog.getByText("labelApply"));
  expect(screen.queryByRole("columnheader", { name: "Beginn" })).toBeNull();
  expect(screen.getByRole("columnheader", { name: "Uhrzeit" })).toBeTruthy();
  await user.click(screen.getByText("labelSaveView"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({
      preferences: expect.objectContaining({
        columns: expect.arrayContaining([
          { id: "day", hidden: true, separateTime: true },
        ]),
      }),
    }),
  );
  const input = {
    databaseId: journal.id,
    tableId: showings.id,
    rowId: "evening",
    columnId: "day",
    timeColumnId: "time",
  };
  await user.click(
    within(screen.getByText(/7:30:00/).closest("td")!).getByRole("button"),
  );
  expect(client.execute).toHaveBeenLastCalledWith(input);
  act(() =>
    client.actionOptionsByAction.get(lockRow).onSuccess({
      input,
      data: { lockToken: "token", value: "2026-03-30", timeValue: "19:30" },
    }),
  );
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByLabelText("types.time")),
  );
});

it("uses the combined header and chronological order when a previously separate time is sorted", async () => {
  const user = userEvent.setup();
  render(
    <DatabaseGrid
      {...grid}
      table={showings}
      preferences={{
        sort: "time:asc",
        columns: [{ id: "day", hidden: false, separateTime: true }],
      }}
    />,
  );
  const titles = () =>
    screen
      .getAllByRole("row")
      .slice(1, 4)
      .map((row) => row.children[0]!.textContent);
  expect(titles()).toEqual(["2", "3", "1"]);
  await user.click(screen.getByText("labelView"));
  const dialog = within(await screen.findByRole("dialog"));
  await user.click(dialog.getByRole("switch", { name: "labelSeparateTime" }));
  await user.click(dialog.getByText("labelApply"));
  expect(titles()).toEqual(["2", "1", "3"]);
  expect(
    screen
      .getByRole("columnheader", { name: "Beginn" })
      .getAttribute("aria-sort"),
  ).toBe("ascending");
  expect(screen.getByText("labelSaveView")).toBeTruthy();
  await user.click(screen.getByText("labelReset"));
  expect(titles()).toEqual(["2", "3", "1"]);
});

it("offers retry after a stalled handshake and ignores the replaced room", async () => {
  vi.useFakeTimers();
  render(<DatabaseView {...grid} revision={initialRevision} />, {
    wrapper: SidebarProvider,
  });
  const stalled = latestRoom();
  expect(screen.getByRole("status").textContent).toBe("descriptionConnecting");
  stalled.receive("unavailable");
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(screen.getByRole("alert").textContent).toBe("errorLoadingTable");
  expect(screen.queryByText(journal.name)).toBeNull();
  expectDraftHidden();
  fireEvent.click(screen.getByRole("button", { name: "labelRetry" }));
  expect(client.refresh).toHaveBeenCalledOnce();
  expect(screen.queryByRole("alert")).toBeNull();
  const replacement = latestRoom();
  expect(replacement.target.subscriptionId).not.toBe(
    stalled.target.subscriptionId,
  );
  stalled.receive(initialRevision);
  expectDraftHidden();
  replacement.receive(initialRevision);
  expect(screen.getByRole("table")).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(15_000));
  expect(screen.queryByText("errorLoadingTable")).toBeNull();
});

it("waits for a private handshake and refreshes only on visible changes", async () => {
  vi.useFakeTimers();
  const view = render(<DatabaseView {...grid} revision={initialRevision} />, {
    wrapper: SidebarProvider,
  });
  const room = latestRoom();
  expect(room.target).toMatchObject({
    databaseId: journal.id,
    subscriptionId: expect.any(String),
  });
  expect(room.target.tableId).toBeUndefined();
  expect(room.sendStateless).toHaveBeenCalledExactlyOnceWith("subscribe");
  expect(screen.queryByRole("table")).toBeNull();
  room.receive(initialRevision);
  expect(screen.getByText("Metropolis")).toBeTruthy();
  const table = screen.getByRole("table");
  await act(() => vi.advanceTimersByTimeAsync(30000));
  expect(room.sendStateless).toHaveBeenCalledTimes(1);
  expect(client.execute).not.toHaveBeenCalled();
  expect(client.refresh).not.toHaveBeenCalled();
  room.receive(changedRevision);
  expect(client.refresh).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("table")).toBe(table);
  expect(screen.queryByText("descriptionConnecting")).toBeNull();
  view.rerender(<DatabaseView {...grid} revision={changedRevision} />);
  expect(screen.getByRole("table")).toBe(table);
  room.receive(changedRevision);
  expect(client.refresh).toHaveBeenCalledTimes(1);
  room.receive("unavailable");
  expect(screen.queryByRole("table")).toBeNull();
  room.receive("bogus");
  expect(screen.queryByRole("table")).toBeNull();
  room.receive(changedRevision);
  expect(screen.getByRole("table")).toBeTruthy();
  expect(client.refresh).toHaveBeenCalledTimes(1);
  room.receive(newAccess);
  expect(screen.queryByText("Metropolis")).toBeNull();
  expect(client.refresh).toHaveBeenCalledTimes(2);
  expect(rooms.size).toBe(1);
});

it("keeps an open cell draft and its lease through a background refresh", async () => {
  const view = render(<DatabaseView {...grid} revision={initialRevision} />, {
    wrapper: SidebarProvider,
  });
  const room = latestRoom();
  room.receive(initialRevision);
  fireEvent.click(screen.getAllByLabelText("labelEditCell")[0]!);
  const input = client.execute.mock.lastCall![0];
  act(() =>
    client.actionOptionsByAction
      .get(lockRow)
      .onSuccess({ input, data: { value: "Title", lockToken: "lease" } }),
  );
  const field = await screen.findByDisplayValue("Title");
  fireEvent.change(field, { target: { value: "Draft title" } });
  const dialog = screen.getByRole("dialog");
  room.receive(changedRevision);
  expect(screen.getByRole("dialog")).toBe(dialog);
  expect(within(dialog).getByDisplayValue("Draft title")).toBe(field);
  expect(screen.queryByText("descriptionConnecting")).toBeNull();
  expect(client.execute).toHaveBeenCalledTimes(1);
  view.rerender(<DatabaseView {...grid} revision={changedRevision} />);
  expect(screen.getByRole("dialog")).toBe(dialog);
  expect(within(dialog).getByDisplayValue("Draft title")).toBe(field);
  expect(client.execute).toHaveBeenCalledTimes(1);
  room.receive(newAccess);
  expect(screen.queryByDisplayValue("Draft title")).toBeNull();
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({ lockToken: "lease" }),
  );
});

describe("background updates to saved views", () => {
  const oldTitle = "Die Reise zum Mond";
  const newTitle = "New screening";
  function openView(viewId = "dates") {
    const row = planning.rows[0]!;
    const page = (revision: string, title: string, time: string) => (
      <DatabaseView
        {...grid}
        database={{
          ...planningDatabase,
          tables: [
            {
              ...planning,
              rows: [{ ...row, values: { ...row.values, title, time } }],
            },
          ],
        }}
        revision={revision}
        viewId={viewId}
      />
    );
    const view = render(page(initialRevision, oldTitle, "19:30"), {
      wrapper: SidebarProvider,
    });
    const room = latestRoom();
    room.receive(initialRevision);
    return {
      room,
      server: () => view.rerender(page(changedRevision, newTitle, "20:15")),
      socket: () => room.receive(changedRevision),
    };
  }

  it.each(["socket", "server"] as const)(
    "keeps the calendar visible and shows the new time only after confirmation (%s first)",
    (first) => {
      const updates = openView();
      const calendar = screen.getByRole("tablist");
      const entry = screen.getByTitle("19:30 · " + oldTitle);
      updates[first]();
      expect(screen.getByRole("tablist")).toBe(calendar);
      expect(screen.getByTitle("19:30 · " + oldTitle)).toBe(entry);
      expect(screen.queryByText(newTitle)).toBeNull();
      expect(screen.queryByText("descriptionConnecting")).toBeNull();
      expect(client.refresh).toHaveBeenCalledTimes(first === "socket" ? 1 : 0);
      updates[first === "socket" ? "server" : "socket"]();
      expect(screen.getByRole("tablist")).toBe(calendar);
      expect(screen.getByTitle("20:15 · " + newTitle)).toBeTruthy();
      expect(screen.queryByText(oldTitle)).toBeNull();
      expect(client.execute).not.toHaveBeenCalled();
    },
  );

  it.each(["board", "timeline", "gantt"])(
    "keeps the verified %s visible while external changes load",
    (viewId) => {
      const { socket, server } = openView(viewId);
      const title = screen.getByText(oldTitle);
      socket();
      expect(screen.getByText(oldTitle)).toBe(title);
      expect(screen.queryByText("descriptionConnecting")).toBeNull();
      server();
      expect(screen.getByText(newTitle)).toBeTruthy();
      expect(screen.queryByText(oldTitle)).toBeNull();
    },
  );

  it.each([
    ["an outage", "unavailable"],
    ["a denial", "denied"],
    ["a policy change", newAccess],
  ] as const)(
    "hides the calendar after %s during refresh until a new revision matches",
    (_, message) => {
      const { room, server, socket } = openView();
      server();
      expect(screen.getByRole("tablist")).toBeTruthy();
      room.receive(message);
      expect(screen.queryByRole("tablist")).toBeNull();
      expect(screen.getByText("descriptionConnecting")).toBeTruthy();
      room.receive(initialRevision);
      expect(screen.queryByRole("tablist")).toBeNull();
      socket();
      expect(screen.getByRole("tablist")).toBeTruthy();
      expect(screen.getByText(newTitle)).toBeTruthy();
    },
  );

  it("stops showing stale data when the server does not catch up", async () => {
    vi.useFakeTimers();
    const { socket, server } = openView();
    socket();
    await act(() => vi.advanceTimersByTimeAsync(4999));
    expect(screen.getByRole("tablist")).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByText("descriptionConnecting")).toBeTruthy();
    server();
    expect(screen.getByRole("tablist")).toBeTruthy();
    expect(screen.getByText(newTitle)).toBeTruthy();
  });
});

it("blocks the view after disconnect and rejects late responses until a new sync", () => {
  vi.useFakeTimers();
  const view = render(<DatabaseView {...grid} revision={initialRevision} />, {
    wrapper: SidebarProvider,
  });
  const room = latestRoom();
  room.receive(initialRevision);
  for (const event of ["authenticationFailed", "close", "status"]) {
    act(() => {
      room.emit(event, { status: "disconnected" });
    });
    room.receive(initialRevision);
    expect(screen.queryByRole("table")).toBeNull();
    act(() => {
      room.emit("synced", { state: true });
    });
    expect(screen.queryByRole("table")).toBeNull();
    room.receive(initialRevision);
    expect(screen.getByRole("table")).toBeTruthy();
  }
  expect(room.sendStateless).toHaveBeenCalledTimes(4);
  fireEvent(window, new Event("offline"));
  expect(screen.queryByRole("table")).toBeNull();
  expect(room.listenerCount("stateless")).toBe(0);
  fireEvent(window, new Event("online"));
  room.receive(initialRevision);
  expect(screen.queryByRole("table")).toBeNull();
  const fresh = latestRoom();
  expect(fresh.target.subscriptionId).not.toBe(room.target.subscriptionId);
  fresh.receive(initialRevision);
  expect(screen.getByRole("table")).toBeTruthy();
  expect(client.refresh).not.toHaveBeenCalled();
  view.unmount();
  expect(fresh.listenerCount("stateless")).toBe(0);
});

const interruptions = ["switching tabs", "a lost connection"] as const;
function expectDraftHidden() {
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
}

function interruptDraft(reason: (typeof interruptions)[number]) {
  const previous = latestRoom();
  const subscriptions = previous.sendStateless.mock.calls.length;
  const calls = client.execute.mock.calls.length;
  if (reason === "switching tabs") {
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    try {
      fireEvent(document, new Event("visibilitychange"));
      expectDraftHidden();
      hidden.mockReturnValue(false);
      fireEvent(document, new Event("visibilitychange"));
      expect(latestRoom().target.subscriptionId).not.toBe(
        previous.target.subscriptionId,
      );
      // A late reply to the old subscription cannot restore a draft.
      previous.receive(initialRevision);
      expect(latestRoom().sendStateless).toHaveBeenCalledExactlyOnceWith(
        "subscribe",
      );
    } finally {
      hidden.mockRestore();
    }
  } else {
    act(() => {
      previous.isSynced = false;
      previous.emit("close");
    });
    expectDraftHidden();
    previous.receive(initialRevision);
    expectDraftHidden();
    act(() => {
      previous.isSynced = true;
      previous.emit("synced", { state: true });
    });
    expect(previous.sendStateless).toHaveBeenCalledTimes(subscriptions + 1);
  }
  expectDraftHidden();
  expect(client.execute).toHaveBeenCalledTimes(calls);
  return latestRoom();
}

async function editFilmTitle() {
  fireEvent.click(screen.getAllByLabelText("labelEditCell")[0]!);
  const input = client.execute.mock.lastCall![0];
  const data = { value: "Die Reise zum Mond", lockToken: "film-lease" };
  act(() =>
    client.actionOptionsByAction.get(lockRow).onSuccess({ input, data }),
  );
  fireEvent.change(await screen.findByDisplayValue(data.value), {
    target: { value: "My private edit" },
  });
  return data;
}

it.each(interruptions)(
  "restores a cell draft after %s and waits for the existing lease before saving",
  async (reason) => {
    render(<DatabaseView {...grid} revision={initialRevision} />, {
      wrapper: SidebarProvider,
    });
    latestRoom().receive(initialRevision);
    const data = await editFilmTitle();
    const resumed = interruptDraft(reason);
    const renewal = Promise.withResolvers<{ data: typeof data }>();
    client.execute.mockReturnValueOnce(renewal.promise);
    resumed.receive(initialRevision);
    const target = {
      databaseId: journal.id,
      tableId: films.id,
      rowId: films.rows[0]!.id,
      lockToken: data.lockToken,
    };
    await waitFor(() =>
      expect(client.execute).toHaveBeenLastCalledWith({
        ...target,
        columnId: "title",
        resumeAs: grid.userId,
      }),
    );
    const form = within(await screen.findByRole("dialog"));
    expect(form.getByDisplayValue("My private edit")).toBeTruthy();
    const save = form.getByText("labelSave").closest("button")!;
    expect(save.disabled).toBe(true);
    fireEvent.click(save);
    expect(client.execute).toHaveBeenCalledTimes(2);
    await act(async () => {
      renewal.resolve({ data });
      await renewal.promise;
    });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    expect(client.execute).toHaveBeenLastCalledWith({
      ...target,
      values: { title: "My private edit" },
    });
    expect(client.refresh).not.toHaveBeenCalled();
  },
);

it.each(interruptions)(
  "keeps a new row private after %s until the refreshed revision matches",
  async (reason) => {
    const view = render(<DatabaseView {...grid} revision={initialRevision} />, {
      wrapper: SidebarProvider,
    });
    latestRoom().receive(initialRevision);
    fireEvent.click(screen.getByText("labelNewRow"));
    const form = within(await screen.findByRole("dialog"));
    fireEvent.change(form.getByLabelText("Titel"), {
      target: { value: "Private proposal" },
    });
    fireEvent.change(form.getByLabelText("Jahr"), {
      target: { value: "1984" },
    });
    const resumed = interruptDraft(reason);
    resumed.receive(changedRevision);
    expect(client.refresh).toHaveBeenCalledTimes(1);
    expectDraftHidden();
    view.rerender(<DatabaseView {...grid} revision={initialRevision} />);
    expectDraftHidden();
    view.rerender(<DatabaseView {...grid} revision={changedRevision} />);
    const restored = within(await screen.findByRole("dialog"));
    expect(restored.getByDisplayValue("Private proposal")).toBeTruthy();
    expect(restored.getByDisplayValue("1984")).toBeTruthy();
    expect(client.execute).not.toHaveBeenCalled();
    fireEvent.click(restored.getByText("labelCreate"));
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      databaseId: journal.id,
      tableId: films.id,
      values: { title: "Private proposal", year: 1984 },
    });
  },
);

it.each(["cell", "new row"])(
  "discards the private %s draft when write access was revoked while away",
  async (kind) => {
    const props = { ...grid, canConfigure: false };
    const view = render(
      <DatabaseView {...props} revision={initialRevision} />,
      {
        wrapper: SidebarProvider,
      },
    );
    latestRoom().receive(initialRevision);
    if (kind === "cell") await editFilmTitle();
    else {
      fireEvent.click(screen.getByText("labelNewRow"));
      fireEvent.change(await screen.findByLabelText("Titel"), {
        target: { value: "My private edit" },
      });
    }
    const resumed = interruptDraft(
      kind === "cell" ? "switching tabs" : "a lost connection",
    );
    resumed.receive(newAccess);
    expectDraftHidden();
    view.rerender(
      <DatabaseView {...props} canWrite={false} revision={newAccess} />,
    );
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.queryByText("labelNewRow")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByDisplayValue("My private edit")).toBeNull();
    if (kind === "cell") {
      expect(client.execute).toHaveBeenCalledTimes(2);
      expect(client.execute).toHaveBeenLastCalledWith({
        databaseId: journal.id,
        tableId: films.id,
        rowId: films.rows[0]!.id,
        lockToken: "film-lease",
      });
    } else expect(client.execute).not.toHaveBeenCalled();
    resumed.receive(initialRevision);
    view.rerender(<DatabaseView {...props} revision={initialRevision} />);
    expect(screen.getByText("labelNewRow")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  },
);

it("keeps the draft on a busy row and uses only the replacement lease after retry", async () => {
  render(<DatabaseView {...grid} revision={initialRevision} />, {
    wrapper: SidebarProvider,
  });
  const room = latestRoom();
  room.receive(initialRevision);
  const data = await editFilmTitle();
  room.receive("unavailable");
  expectDraftHidden();
  client.execute.mockResolvedValueOnce({
    serverError: "INTERNAL_SERVER_ERROR",
  });
  room.receive(initialRevision);
  const retry = await screen.findByText("labelRetry");
  expect(screen.getByText("errorLease")).toBeTruthy();
  const save = screen.getByText("labelSave").closest("button")!;
  expect(save.disabled).toBe(true);
  fireEvent.submit(save.form!);
  expect(client.execute).toHaveBeenCalledTimes(2);
  client.execute.mockResolvedValueOnce({
    data: { ...data, lockToken: "replacement" },
  });
  fireEvent.click(retry);
  await waitFor(() => expect(save.disabled).toBe(false));
  expect(screen.queryByText("errorCellConflict")).toBeNull();
  fireEvent.click(save);
  expect(client.execute).toHaveBeenCalledTimes(4);
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({
      lockToken: "replacement",
      values: { title: "My private edit" },
    }),
  );
  act(() => client.actionOptionsByAction.get(updateRow).onSuccess());
  expect(client.execute).toHaveBeenCalledTimes(4);
});

it("warns before overwriting a concurrent change and resets approval on the next interruption", async () => {
  render(<DatabaseView {...grid} revision={initialRevision} />, {
    wrapper: SidebarProvider,
  });
  latestRoom().receive(initialRevision);
  await editFilmTitle();
  for (const value of ["First change", "Another change"]) {
    const resumed = interruptDraft("a lost connection");
    client.execute.mockResolvedValueOnce({ data: { value, lockToken: value } });
    resumed.receive(initialRevision);
    expect(await screen.findByText("errorCellConflict")).toBeTruthy();
    const form = within(screen.getByRole("dialog"));
    expect(form.getByText(value)).toBeTruthy();
    expect(form.getByDisplayValue("My private edit")).toBeTruthy();
    const save = form.getByText("labelSave").closest("button")!;
    expect(save.disabled).toBe(true);
    const calls = client.execute.mock.calls.length;
    fireEvent.submit(save.form!);
    expect(client.execute).toHaveBeenCalledTimes(calls);
    fireEvent.click(form.getByText("labelOverwriteCell"));
    expect(save.disabled).toBe(false);
  }
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({
      lockToken: "Another change",
      values: { title: "My private edit" },
    }),
  );
});

it("checks both date and time after an expired lease even when only the time changed", async () => {
  render(
    <DatabaseView
      {...grid}
      database={{ ...journal, tables: [showings] }}
      revision={initialRevision}
    />,
    { wrapper: SidebarProvider },
  );
  latestRoom().receive(initialRevision);
  fireEvent.click(screen.getAllByLabelText("labelEditCell")[1]!);
  const input = client.execute.mock.lastCall![0];
  const data = {
    value: "2026-03-30",
    timeValue: "19:30",
    lockToken: "evening",
  };
  act(() =>
    client.actionOptionsByAction.get(lockRow).onSuccess({ input, data }),
  );
  fireEvent.change(await screen.findByDisplayValue("19:30"), {
    target: { value: "20:15" },
  });
  const resumed = interruptDraft("switching tabs");
  client.execute.mockResolvedValueOnce({
    data: { ...data, timeValue: "20:00", lockToken: "new" },
  });
  resumed.receive(initialRevision);
  expect(await screen.findByText("errorCellConflict")).toBeTruthy();
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({
      columnId: "day",
      timeColumnId: "time",
      lockToken: "evening",
    }),
  );
  expect(screen.getByDisplayValue("20:15")).toBeTruthy();
  expect(within(screen.getByRole("dialog")).getByText(/20:00/)).toBeTruthy();
  fireEvent.click(screen.getByText("labelCancel"));
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({ lockToken: "new", rowId: "evening" }),
  );
});

it("releases a late replacement lock and never restores a draft after explicit denial", async () => {
  render(<DatabaseView {...grid} revision={initialRevision} />, {
    wrapper: SidebarProvider,
  });
  latestRoom().receive(initialRevision);
  const data = await editFilmTitle();
  const resumed = interruptDraft("switching tabs");
  const pending = Promise.withResolvers<{ data: typeof data }>();
  client.execute.mockReturnValueOnce(pending.promise);
  resumed.receive(initialRevision);
  await waitFor(() => expect(client.execute).toHaveBeenCalledTimes(2));
  resumed.receive("denied");
  expectDraftHidden();
  await act(async () => {
    pending.resolve({ data: { ...data, lockToken: "late" } });
    await pending.promise;
  });
  expect(client.execute).toHaveBeenLastCalledWith({
    databaseId: journal.id,
    tableId: films.id,
    rowId: films.rows[0]!.id,
    lockToken: "late",
  });
  resumed.receive(initialRevision);
  expect(screen.getByRole("table")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("preserves an unsaved table form through an interruption and removes it on failed authentication", async () => {
  render(<DatabaseView {...grid} revision={initialRevision} />, {
    wrapper: SidebarProvider,
  });
  latestRoom().receive(initialRevision);
  await chooseNewTable();
  fireEvent.change(await screen.findByLabelText("labelName"), {
    target: { value: "Unpublished table" },
  });
  const room = interruptDraft("switching tabs");
  room.receive(initialRevision);
  expect(await screen.findByDisplayValue("Unpublished table")).toBeTruthy();
  act(() => {
    room.emit("authenticationFailed");
  });
  expectDraftHidden();
  act(() => {
    room.emit("synced", { state: true });
  });
  room.receive(initialRevision);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(client.execute).not.toHaveBeenCalled();
});

it.each(["cell", "new row"])(
  "keeps a %s draft for copying without writing into a changed column",
  async (kind) => {
    const view = render(<DatabaseView {...grid} revision={initialRevision} />, {
      wrapper: SidebarProvider,
    });
    latestRoom().receive(initialRevision);
    if (kind === "cell") await editFilmTitle();
    else {
      fireEvent.click(screen.getByText("labelNewRow"));
      fireEvent.change(await screen.findByLabelText("Titel"), {
        target: { value: "My private edit" },
      });
    }
    const before = client.execute.mock.calls.length;
    interruptDraft("switching tabs").receive(changedRevision);
    const database = {
      ...journal,
      tables: [{ ...films, columns: films.columns.slice(1) }],
    };
    view.rerender(
      <DatabaseView {...grid} database={database} revision={changedRevision} />,
    );
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByDisplayValue("My private edit")).toBeTruthy();
    expect(
      dialog.getByText(
        kind === "cell" ? "errorCellColumnChanged" : "errorRowColumnChanged",
      ),
    ).toBeTruthy();
    const save = dialog
      .getByText(kind === "cell" ? "labelSave" : "labelCreate")
      .closest("button")!;
    expect(save.disabled).toBe(true);
    fireEvent.submit(save.form!);
    expect(client.execute).toHaveBeenCalledTimes(before);
  },
);

it("discards a draft before re-locking if a refreshed row no longer passes its write filter", async () => {
  const props = { ...grid, canConfigure: false };
  const view = render(<DatabaseView {...props} revision={initialRevision} />, {
    wrapper: SidebarProvider,
  });
  latestRoom().receive(initialRevision);
  await editFilmTitle();
  interruptDraft("a lost connection").receive(changedRevision);
  const database = {
    ...journal,
    tables: [
      {
        ...films,
        rows: films.rows.map((row) => ({ ...row, canWrite: false })),
      },
    ],
  };
  view.rerender(
    <DatabaseView {...props} database={database} revision={changedRevision} />,
  );
  expect(screen.getByRole("table")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(client.execute).toHaveBeenCalledTimes(2);
  expect(client.execute).toHaveBeenLastCalledWith({
    databaseId: journal.id,
    tableId: films.id,
    rowId: films.rows[0]!.id,
    lockToken: "film-lease",
  });
});

it("checks a resumed tab, rejects a stalled handshake and catches changes during initial loading", async () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  try {
    const view = render(<DatabaseView {...grid} revision={initialRevision} />, {
      wrapper: SidebarProvider,
    });
    expect(rooms.size).toBe(0);
    expect(screen.queryByRole("table")).toBeNull();
    hidden.mockReturnValue(false);
    fireEvent(document, new Event("visibilitychange"));
    const room = latestRoom();
    expect(room.sendStateless).toHaveBeenCalledExactlyOnceWith("subscribe");
    await act(() => vi.advanceTimersByTimeAsync(20000));
    room.receive(initialRevision);
    expect(screen.queryByRole("table")).toBeNull();
    fireEvent(window, new Event("pagehide"));
    fireEvent(window, new Event("pageshow"));
    latestRoom().receive(changedRevision);
    expect(client.refresh).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText("Metropolis")).toBeNull();
    view.rerender(<DatabaseView {...grid} revision={changedRevision} />);
    expect(screen.getByRole("table")).toBeTruthy();
  } finally {
    hidden.mockRestore();
  }
});

it("refreshes once when a visible lease expires without polling the database", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2030-01-02T09:59:58Z"));
  render(<DatabaseView {...grid} revision={initialRevision} />, {
    wrapper: SidebarProvider,
  });
  latestRoom().receive(initialRevision);
  await act(() => vi.advanceTimersByTimeAsync(2499));
  expect(client.refresh).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(30000));
  expect(client.refresh).toHaveBeenCalledTimes(1);
  expect(latestRoom().sendStateless).toHaveBeenCalledTimes(1);
});

it("navigates to the new table after success", async () => {
  render(<DatabaseView {...grid} />, { wrapper: SidebarProvider });
  await chooseNewTable();
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("labelName"), {
    target: { value: "Second" },
  });
  fireEvent.click(dialog.getByText("labelCreate"));
  expect(client.execute).toHaveBeenCalledWith({
    databaseId: journal.id,
    name: "Second",
    rowAccess: {
      userRead: { mode: "all" },
      editorRead: { mode: "all" },
      editorWrite: { mode: "all" },
    },
  });
  act(() =>
    client.actionOptionsByAction
      .get(addTable)
      .onSuccess({ data: { id: "next" } }),
  );
  expect(client.push).toHaveBeenCalledWith(
    "/app/databases/" + journal.id + "?table=next",
  );
});

async function chooseNewTable(user = userEvent.setup()) {
  await user.click(screen.getByLabelText("views.labelAdd"));
  await user.click(
    await screen.findByRole("menuitem", { name: "labelNewTable" }),
  );
}

async function chooseAccess(
  user: ReturnType<typeof userEvent.setup>,
  field: string,
  mode: string,
) {
  await user.click(
    screen.getByRole("combobox", { name: "accessRules." + field }),
  );
  await user.click(
    await screen.findByRole("option", { name: "accessModes." + mode }),
  );
}

it("creates a restricted table and preserves the draft after an error", async () => {
  const user = userEvent.setup();
  const result = render(<DatabaseView {...grid} />, {
    wrapper: SidebarProvider,
  });
  await chooseNewTable(user);
  const dialog = within(await screen.findByRole("dialog"));
  const name = dialog.getByLabelText("labelName");
  expect(dialog.getAllByText("accessModes.all")).toHaveLength(3);
  await user.type(name, "Personal notes");
  await chooseAccess(user, "editorWrite", "none");
  await chooseAccess(user, "userRead", "own");
  await user.click(dialog.getByText("labelCreate"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    databaseId: journal.id,
    name: "Personal notes",
    rowAccess: {
      userRead: { mode: "own" },
      editorRead: { mode: "all" },
      editorWrite: { mode: "none" },
    },
  });
  client.actionErrored = true;
  result.rerender(<DatabaseView {...grid} />);
  expect(dialog.getByText("errorTable")).toBeTruthy();
  expect((name as HTMLInputElement).value).toBe("Personal notes");
  expect(dialog.getByText("accessModes.own")).toBeTruthy();
  expect(dialog.getByText("accessModes.none")).toBeTruthy();
  expect(client.push).not.toHaveBeenCalled();
});

it("shows the read-only owner field with names and never exposes owner IDs", () => {
  const hiddenId = "d8ff3b9f-eb1a-476b-ad33-7c019692ec08";
  const table = {
    ...personalNotes,
    rows: [
      ...personalNotes.rows,
      {
        id: "missing",
        values: {},
        owner: { name: hiddenId, userId: hiddenId },
      },
    ],
  };
  const result = render(<DatabaseGrid {...grid} table={table} />);
  expect(screen.getByText("descriptionAdminRowAccess")).toBeTruthy();
  const header = screen.getByRole("columnheader", { name: "labelOwner" });
  expect(header.querySelector("button")).toBeNull();
  const owner = screen.getByText("Max Meier").closest("td")!;
  expect(owner.querySelector("button")).toBeNull();
  expect(screen.getByText("labelNoOwner")).toBeTruthy();
  expect(screen.getByText("labelUnknownOwner")).toBeTruthy();
  expect(result.container.innerHTML).not.toContain(hiddenId);
  expect(screen.getByText("labelNewRow").closest("td")?.colSpan).toBe(
    table.columns.length + 3,
  );
  result.rerender(
    <DatabaseGrid {...grid} table={{ ...table, ownRowsOnly: false }} />,
  );
  expect(screen.queryByText("labelOwner")).toBeNull();
  expect(screen.queryByText("Max Meier")).toBeNull();
});

it.each([true, false])(
  "shows the restriction without table settings to non-admin viewers (canWrite %s)",
  (canWrite) => {
    const table = { ...personalNotes, rows: personalNotes.rows.slice(0, 1) };
    render(
      <DatabaseGrid
        {...grid}
        table={table}
        canWrite={canWrite}
        canConfigure={false}
      />,
    );
    expect(screen.getByText("labelOwnRowsOnly")).toBeTruthy();
    expect(screen.queryByText("descriptionAdminRowAccess")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "labelOwnRowsOnly" }),
    ).toBeNull();
    expect(screen.queryByText("labelRowAccess")).toBeNull();
    expect(screen.getByText("Max Meier")).toBeTruthy();
    expect(Boolean(screen.queryByText("labelNewRow"))).toBe(canWrite);
    expect(Boolean(screen.queryByLabelText("labelDeleteRow"))).toBe(canWrite);
    expect(Boolean(screen.queryAllByLabelText("labelEditCell").length)).toBe(
      canWrite,
    );
  },
);

it.each([false, true])(
  "protects editor writes and uploads with ownRowsOnly %s while preserving downloads, history and admin writes",
  async (ownRowsOnly) => {
    const table: DatabaseTable = {
      ...personalNotes,
      editorsReadOnly: true,
      ownRowsOnly,
      columns: [{ id: "document", type: "attachment", name: "Document" }],
      rows: [
        {
          id: "one",
          values: {
            document: [
              {
                name: "Notes.pdf",
                type: "application/pdf",
                size: 15,
                path: "notes",
              },
            ],
          },
        },
      ],
    };
    const props = {
      userId: "max",
      database: { ...journal, tables: [table] },
      canWrite: true,
      canConfigure: false,
    };
    const result = render(<DatabaseView {...props} />, {
      wrapper: SidebarProvider,
    });
    expect(screen.getByText("labelEditorsReadOnly")).toBeTruthy();
    expect(Boolean(screen.queryByText("labelOwnRowsOnly"))).toBe(ownRowsOnly);
    expect(screen.getByLabelText("labelHistory")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Notes.pdf" })).toBeTruthy();
    expect(screen.queryByText("labelNewRow")).toBeNull();
    expect(screen.queryByLabelText("labelEditCell")).toBeNull();
    expect(screen.queryByLabelText("labelDeleteRow")).toBeNull();
    expect(screen.queryByText("labelRowAccess")).toBeNull();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    result.rerender(<DatabaseView {...props} canWrite={false} />);
    expect(screen.getByText("labelEditorsReadOnly")).toBeTruthy();
    expect(screen.queryByLabelText("labelHistory")).toBeNull();
    result.rerender(<DatabaseView {...props} canConfigure />);
    expect(screen.getByText("labelNewRow")).toBeTruthy();
    expect(screen.getByLabelText("labelEditCell")).toBeTruthy();
    expect(screen.getByLabelText("labelDeleteRow")).toBeTruthy();
    expect(screen.getByText("labelRowAccess")).toBeTruthy();
    fireEvent.click(screen.getByText("labelNewRow"));
    expect(document.querySelector('input[type="file"]')).toBeTruthy();
  },
);

it("drops an open row editor when the table becomes read-only", async () => {
  const props = { ...grid, canConfigure: false };
  const result = render(<DatabaseView {...props} />, {
    wrapper: SidebarProvider,
  });
  fireEvent.click(screen.getByText("labelNewRow"));
  expect(await screen.findByRole("dialog")).toBeTruthy();
  result.rerender(
    <DatabaseView
      {...props}
      database={{ ...journal, tables: [{ ...films, editorsReadOnly: true }] }}
    />,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByText("labelNewRow")).toBeNull();
  expect(screen.getByText("labelEditorsReadOnly")).toBeTruthy();
  expect(client.execute).not.toHaveBeenCalled();
});

it.each([false, true])(
  "changes only editor write access without changing visibility (ownRowsOnly %s)",
  async (ownRowsOnly) => {
    const user = userEvent.setup();
    const table = { ...personalNotes, ownRowsOnly };
    render(<DatabaseGrid {...grid} table={table} />);
    await user.click(screen.getByText("labelRowAccess"));
    const dialog = within(await screen.findByRole("dialog"));
    const save = dialog.getByRole("button", { name: "labelSave" });
    await user.click(save);
    expect(client.execute).not.toHaveBeenCalled();
    await chooseAccess(user, "editorWrite", "none");
    expect(dialog.queryByRole("checkbox")).toBeNull();
    expect(dialog.getByText("descriptionAccessRules")).toBeTruthy();
    await user.click(save);
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      databaseId: journal.id,
      tableId: table.id,
      rowAccess: {
        userRead: { mode: ownRowsOnly ? "own" : "all" },
        editorRead: { mode: ownRowsOnly ? "own" : "all" },
        editorWrite: { mode: "none" },
      },
    });
  },
);

it("requires both confirmations when granting editors write access and opening others' rows", async () => {
  const user = userEvent.setup();
  render(
    <DatabaseGrid
      {...grid}
      table={{ ...personalNotes, editorsReadOnly: true }}
    />,
  );
  await user.click(screen.getByText("labelRowAccess"));
  const dialog = within(await screen.findByRole("dialog"));
  const save = dialog.getByRole("button", { name: "labelSave" });
  await chooseAccess(user, "editorWrite", "all");
  const confirmWrites = dialog.getByRole("checkbox", {
    name: "labelConfirmWrites",
  });
  await user.click(save);
  expect(client.execute).not.toHaveBeenCalled();
  await user.click(confirmWrites);
  expect((save as HTMLButtonElement).disabled).toBe(false);
  await chooseAccess(user, "editorRead", "all");
  expect(confirmWrites.getAttribute("aria-checked")).toBe("false");
  await user.click(
    dialog.getByRole("checkbox", { name: "labelConfirmVisibility" }),
  );
  await user.click(save);
  expect(client.execute).not.toHaveBeenCalled();
  await user.click(confirmWrites);
  await user.click(save);
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    databaseId: journal.id,
    tableId: personalNotes.id,
    rowAccess: {
      userRead: { mode: "own" },
      editorRead: { mode: "all" },
      editorWrite: { mode: "all" },
    },
  });
});

it("requires a fresh confirmation for sharing and never sends the owner field", async () => {
  const user = userEvent.setup();
  const props = { ...grid, table: personalNotes };
  const result = render(<DatabaseGrid {...props} />);
  const open = async () => {
    await user.click(screen.getByRole("button", { name: "labelRowAccess" }));
    const dialog = within(await screen.findByRole("dialog"));
    await chooseAccess(user, "userRead", "all");
    return dialog;
  };
  const first = await open();
  await user.click(first.getByRole("checkbox"));
  await user.click(first.getByText("labelCancel"));
  const dialog = await open();
  const share = dialog.getByRole("button", { name: "labelSave" });
  await user.click(share);
  expect(client.execute).not.toHaveBeenCalled();
  await user.click(
    dialog.getByRole("checkbox", { name: "labelConfirmVisibility" }),
  );
  await user.click(share);
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    databaseId: journal.id,
    tableId: personalNotes.id,
    rowAccess: {
      userRead: { mode: "all" },
      editorRead: { mode: "own" },
      editorWrite: { mode: "all" },
    },
  });
  client.pending = true;
  result.rerender(<DatabaseGrid {...props} />);
  await user.click(share);
  await user.click(dialog.getByText("labelCancel"));
  expect(client.execute).toHaveBeenCalledTimes(1);
  client.pending = false;
  client.actionErrored = true;
  result.rerender(<DatabaseGrid {...props} />);
  expect(dialog.getByText("errorRowAccess")).toBeTruthy();
  expect(dialog.getByRole("checkbox").getAttribute("aria-checked")).toBe(
    "true",
  );
  act(() => client.actionOptionsByAction.get(setTableRowAccess).onSuccess());
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("confirms the restriction for the selected table and closes stale prompts after a live change", async () => {
  const user = userEvent.setup();
  const props = { ...grid, tableId: reviews.id };
  const result = render(<DatabaseView {...props} />, {
    wrapper: SidebarProvider,
  });
  await user.click(screen.getByText("labelRowAccess"));
  const dialog = within(await screen.findByRole("dialog"));
  await chooseAccess(user, "editorRead", "own");
  expect(dialog.getByText("descriptionExistingRows")).toBeTruthy();
  expect(client.execute).not.toHaveBeenCalled();
  await user.click(dialog.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    databaseId: journal.id,
    tableId: reviews.id,
    rowAccess: {
      userRead: { mode: "all" },
      editorRead: { mode: "own" },
      editorWrite: { mode: "all" },
    },
  });
  result.rerender(
    <DatabaseView
      {...props}
      database={{
        ...journal,
        tables: [films, { ...reviews, ownRowsOnly: true }],
      }}
    />,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("labelOwnRowsOnly")).toBeTruthy();
});

it("offers the first table only to administrators", () => {
  const props = { ...grid, database: { ...journal, tables: [] } };
  const result = render(<DatabaseView {...props} canConfigure={false} />, {
    wrapper: SidebarProvider,
  });
  expect(screen.queryByText("labelNewTable")).toBeNull();
  result.rerender(<DatabaseView {...props} />);
  fireEvent.click(screen.getByText("labelNewTable"));
  fireEvent.click(screen.getByText("labelCancel"));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("renders each selected group and omits write actions for readers", () => {
  const result = render(
    <DatabaseGrid
      {...grid}
      preferences={{ group: "genre", sort: "year:desc" }}
      canConfigure={false}
      canWrite={false}
    />,
  );
  expect(screen.getAllByText("Die Reise zum Mond")).toHaveLength(2);
  const width = films.columns.length + 1;
  expect(screen.getAllByRole("columnheader")).toHaveLength(width);
  expect(screen.getByText("Der General").closest("tr")!.cells).toHaveLength(
    width,
  );
  expect(screen.getByText("labelEmpty").closest("td")?.colSpan).toBe(width);
  expect(screen.queryByLabelText("labelNewColumn")).toBeNull();
  expect(screen.queryByLabelText("labelEditCell")).toBeNull();
  expect(screen.queryByText("labelNewRow")).toBeNull();
  result.rerender(
    <DatabaseGrid {...grid} table={reviews} canConfigure={false} />,
  );
  expect(screen.getByText("Die Reise zum Mond")).toBeTruthy();
  expect(screen.getByText(/fantastische/)).toBeTruthy();
  expect(screen.getAllByLabelText("labelEditCell")).toHaveLength(
    reviews.columns.length,
  );
});

it("keeps mixed rows aligned and hides the action column when the filter leaves only read-only rows", () => {
  const props = { ...grid, table: teamNotes, canConfigure: false };
  const { rerender } = render(<DatabaseGrid {...props} />);
  const width = teamNotes.columns.length + 2; // Row number and owner
  const cells = (topic: string) => screen.getByText(topic).closest("tr")!.cells;
  expect(screen.getAllByRole("columnheader")).toHaveLength(width + 1);
  expect(cells("Planung")).toHaveLength(width + 1);
  expect(
    within(cells("Planung")[width]!).getByLabelText("labelDeleteRow"),
  ).toBeTruthy();
  expect(cells("Archiv")).toHaveLength(width + 1);
  expect(cells("Archiv")[width]!.childElementCount).toBe(0);

  rerender(
    <DatabaseGrid
      {...props}
      preferences={{
        filters: [{ columnId: "topic", operator: "equals", value: "Archiv" }],
      }}
    />,
  );
  expect(screen.queryByText("Planung")).toBeNull();
  expect(screen.queryByLabelText("labelDeleteRow")).toBeNull();
  expect(screen.getAllByRole("columnheader")).toHaveLength(width);
  expect(cells("Archiv")).toHaveLength(width);
  expect(screen.getByText("labelNewRow").closest("td")?.colSpan).toBe(width);
});

it("requires a server write grant per row when rule values are private", () => {
  const table = {
    ...teamNotes,
    rowAccess: undefined,
    accessModes: {
      userRead: "filter",
      editorRead: "filter",
      editorWrite: "filter",
      showOwner: true,
    } as const,
    rows: teamNotes.rows.map((row, i) => ({
      ...row,
      canWrite: i === 0 ? undefined : i === 1,
    })),
  };
  const props = { ...grid, table, canConfigure: false };
  const { rerender } = render(<DatabaseGrid {...props} />);
  expect(screen.getByText("labelReadRules")).toBeTruthy();
  expect(screen.getByText("labelWriteRules")).toBeTruthy();
  expect(screen.getAllByLabelText("labelDeleteRow")).toHaveLength(1);
  expect(screen.getAllByLabelText("labelEditCell")).toHaveLength(
    table.columns.length,
  );
  rerender(<DatabaseGrid {...props} canWrite={false} />);
  expect(screen.queryByLabelText("labelDeleteRow")).toBeNull();
  expect(screen.queryByLabelText("labelEditCell")).toBeNull();
});

it("restores the action column when the last visible row is unlocked", () => {
  const props = { ...grid, canConfigure: false };
  const rows = films.rows.filter((row) => row.lock);
  const { rerender } = render(
    <DatabaseGrid {...props} table={{ ...films, rows }} />,
  );
  expect(screen.getAllByRole("columnheader")).toHaveLength(
    films.columns.length + 1,
  );
  expect(screen.queryByLabelText("labelDeleteRow")).toBeNull();
  rerender(
    <DatabaseGrid
      {...props}
      table={{
        ...films,
        rows: rows.map((row) => ({ ...row, lock: undefined })),
      }}
    />,
  );
  expect(screen.getAllByRole("columnheader")).toHaveLength(
    films.columns.length + 2,
  );
  expect(screen.getByLabelText("labelDeleteRow")).toBeTruthy();
});

it("sorts and groups by selected columns with table-specific preferences", async () => {
  const user = userEvent.setup();
  client.pathname = "/app/databases/" + journal.id;
  client.params = new URLSearchParams({
    table: films.id,
    group: "genre",
    sort: "title:asc",
  });
  render(<DatabaseGrid {...grid} />);
  await user.click(screen.getByRole("button", { name: "Jahr" }));
  expect(screen.queryByText("labelGroup")).toBeNull();
  await user.click(
    await screen.findByRole("menuitemradio", { name: "labelDescending" }),
  );
  expect(client.push).toHaveBeenLastCalledWith(
    expect.stringContaining("sort=year%3Adesc"),
  );
  await user.click(screen.getByRole("button", { name: "Gesehen" }));
  await user.click(await screen.findByRole("menuitem", { name: "labelGroup" }));
  expect(client.push).toHaveBeenLastCalledWith(
    expect.stringContaining("group=seen"),
  );
  fireEvent.click(screen.getByText("labelSaveView"));
  expect(client.execute).toHaveBeenLastCalledWith({
    id: client.pathname + "/" + films.id,
    preferences: expect.objectContaining({ group: "genre", sort: "title:asc" }),
  });
  fireEvent.click(screen.getByText("labelReset"));
  expect(client.push).toHaveBeenLastCalledWith(
    client.pathname + "?table=" + films.id,
  );
});

it("lets readers clear active sorting and grouping from a header without editing the schema", async () => {
  const user = userEvent.setup();
  render(
    <DatabaseGrid
      {...grid}
      canConfigure={false}
      canWrite={false}
      preferences={{ sort: "genre:desc", group: "genre" }}
    />,
  );
  const genre = screen.getByRole("columnheader", { name: /Genre/ });
  expect(genre.getAttribute("aria-sort")).toBe("descending");
  await user.click(within(genre).getByRole("button"));
  const menu = within(await screen.findByRole("menu"));
  expect(menu.queryByRole("separator")).toBeNull();
  expect(menu.queryByText("labelEditColumn")).toBeNull();
  expect(menu.getByRole("menuitemradio", { checked: true }).textContent).toBe(
    "labelDescending",
  );
  await user.click(menu.getByText("labelNoSort"));
  expect(client.push).toHaveBeenLastCalledWith(
    expect.stringContaining("sort=none%3Aasc"),
  );
  await user.click(within(genre).getByRole("button"));
  await user.click(await screen.findByText("labelNoGroup"));
  expect(client.push).toHaveBeenLastCalledWith(
    expect.stringContaining("group=none"),
  );
});

it("lets readers filter from a header, combine conditions, save their view and clear it", async () => {
  const user = userEvent.setup();
  const props = { ...grid, canConfigure: false, canWrite: false };
  const { rerender } = render(<DatabaseGrid {...props} />);
  await user.click(screen.getByRole("button", { name: "Jahr" }));
  await user.click(await screen.findByText("labelFilterColumn"));
  const dialog = within(await screen.findByRole("dialog"));
  const choose = async (label: string, value: string) => {
    await user.click(dialog.getAllByRole("combobox", { name: label }).at(-1)!);
    await user.click(await screen.findByRole("option", { name: value }));
  };
  expect(dialog.getByText("Jahr")).toBeTruthy();
  expect((dialog.getByText("labelApply") as HTMLButtonElement).disabled).toBe(
    true,
  );
  await choose("labelCondition", "filterOperators.gte");
  await user.type(dialog.getByRole("spinbutton"), "1926");
  await user.click(dialog.getByText("labelAddCondition"));
  await choose("labelColumn", "Genre");
  await choose("labelValue", "Komödie");
  await user.click(dialog.getByText("labelApply"));
  expect(screen.queryByText("Metropolis")).toBeNull();
  expect(
    screen.getByText("Der General").closest("tr")!.children[0]!.textContent,
  ).toBe("3");
  expect(screen.getByText("labelFilteredRows")).toBeTruthy();
  expect(client.execute).not.toHaveBeenCalled();
  await user.click(screen.getByText("labelSaveView"));
  const preferences = client.execute.mock.calls[0]![0].preferences;
  expect(preferences.filters).toEqual([
    { columnId: "year", operator: "gte", value: 1926 },
    { columnId: "genre", operator: "equals", value: "Komödie" },
  ]);
  expect(preferences.columns).toEqual(columnLayout(films.columns));
  rerender(<DatabaseGrid {...props} preferences={preferences} />);
  expect(screen.queryByText("labelSaveView")).toBeNull();
  await user.click(screen.getByText("labelFilter"));
  await user.click(screen.getAllByLabelText("labelRemoveCondition")[1]!);
  await user.click(screen.getByText("labelCancel"));
  expect(screen.queryByText("Metropolis")).toBeNull();
  await user.click(screen.getByText("labelFilter"));
  await user.click(screen.getByText("labelClearFilters"));
  await user.click(screen.getByText("labelApply"));
  expect(screen.getByText("Metropolis")).toBeTruthy();
  await user.click(screen.getByText("labelSaveView"));
  expect(client.execute.mock.lastCall![0].preferences.filters).toEqual([]);
  await user.click(screen.getByText("labelReset"));
  expect(screen.queryByText("Metropolis")).toBeNull();
});

it("saves changes to joins and parentheses separately and keeps the original precedence on reset", async () => {
  const user = userEvent.setup();
  const filters = [
    { columnId: "seen", operator: "equals" as const, value: true },
    { columnId: "genre", operator: "equals" as const, value: "Drama" },
    { columnId: "genre", operator: "equals" as const, value: "Komödie" },
    { columnId: "year", operator: "gte" as const, value: 1926 },
  ];
  const { rerender } = render(
    <DatabaseGrid {...grid} preferences={{ filters }} />,
  );
  const choose = async (label: string, value: string, index = 0) => {
    await user.click(screen.getAllByRole("combobox", { name: label })[index]!);
    await user.click(await screen.findByRole("option", { name: value }));
  };
  expect(screen.getByText("descriptionNoMatches")).toBeTruthy();
  await user.click(screen.getByText("labelFilter"));
  await choose("labelJoin", "labelOr", 1);
  expect(screen.getByRole("status").textContent).toBe(
    "1 labelAnd 2 labelOr 3 labelAnd 4",
  );
  await user.click(screen.getByText("labelApply"));
  expect(screen.getByText("Metropolis")).toBeTruthy();
  expect(screen.getByText("Der General")).toBeTruthy();
  await user.click(screen.getByText("labelSaveView"));
  const saved = client.execute.mock.lastCall![0].preferences;
  expect(saved.filters[2].join).toBe("or");
  rerender(<DatabaseGrid {...grid} preferences={saved} />);
  expect(screen.queryByText("labelSaveView")).toBeNull();
  await user.click(screen.getByText("labelFilter"));
  await user.click(screen.getByText("labelParentheses"));
  await choose("labelFromCondition", "2 · Genre");
  await choose("labelToCondition", "3 · Genre");
  await user.click(screen.getByText("labelAddGroup"));
  expect(screen.getByRole("status").textContent).toBe(
    "1 labelAnd (2 labelOr 3) labelAnd 4",
  );
  await user.click(screen.getByText("labelApply"));
  expect(screen.getByText("Metropolis")).toBeTruthy();
  expect(screen.queryByText("Der General")).toBeNull();
  await user.click(screen.getByText("labelSaveView"));
  const grouped = client.execute.mock.lastCall![0].preferences;
  expect(grouped.filters).toEqual([
    filters[0],
    { ...filters[1], open: 1 },
    { ...filters[2], close: 1, join: "or" },
    filters[3],
  ]);
  await user.click(screen.getByText("labelReset"));
  expect(screen.getByText("Der General")).toBeTruthy();
  rerender(<DatabaseGrid {...grid} preferences={grouped} />);
  expect(screen.queryByText("Der General")).toBeNull();

  await user.click(screen.getByText("labelFilter"));
  await user.click(screen.getByText("labelParentheses"));
  await user.click(screen.getByLabelText("labelRemoveGroup"));
  await user.click(screen.getByText("labelApply"));
  expect(screen.getByText("Der General")).toBeTruthy();
});

it("nests only compatible ranges and retains their joins when editing or removing fields", async () => {
  const user = userEvent.setup();
  const filters = [
    { columnId: "title", operator: "isNotEmpty" as const },
    { columnId: "genre", operator: "isNotEmpty" as const, open: 1 },
    {
      columnId: "rating",
      operator: "isEmpty" as const,
      close: 1,
      join: "or" as const,
    },
    { columnId: "year", operator: "isNotEmpty" as const },
  ];
  render(<DatabaseGrid {...grid} preferences={{ filters }} />);
  await user.click(screen.getByText("labelFilter"));
  await user.click(screen.getByText("labelParentheses"));
  await user.click(screen.getByRole("combobox", { name: "labelToCondition" }));
  expect(screen.queryByRole("option", { name: "2 · Genre" })).toBeNull();
  await user.click(
    await screen.findByRole("option", { name: "3 · Bewertung" }),
  );
  await user.click(screen.getByText("labelAddGroup"));
  await user.click(
    screen.getAllByRole("combobox", { name: "labelColumn" })[2]!,
  );
  await user.click(await screen.findByRole("option", { name: "Gesehen" }));
  await user.click(
    screen.getAllByRole("combobox", { name: "labelCondition" })[2]!,
  );
  await user.click(
    await screen.findByRole("option", { name: "filterOperators.isEmpty" }),
  );
  expect(screen.getByRole("status").textContent).toBe(
    "(1 labelAnd (2 labelOr 3)) labelAnd 4",
  );
  await user.click(screen.getAllByLabelText("labelRemoveCondition")[1]!);
  expect(screen.getByRole("status").textContent).toBe(
    "(1 labelAnd 2) labelAnd 3",
  );
  await user.click(screen.getByText("labelApply"));
  expect(screen.getByText("Sonnenaufgang")).toBeTruthy();
  expect(screen.queryByText("Metropolis")).toBeNull();
});

it("keeps an empty filter result distinct from an empty table and restores the original rows", async () => {
  const user = userEvent.setup();
  render(<DatabaseGrid {...grid} />);
  await user.click(screen.getByText("labelFilter"));
  const dialog = within(await screen.findByRole("dialog"));
  await user.type(dialog.getByRole("textbox"), "atlantis");
  await user.click(dialog.getByText("labelApply"));
  expect(screen.getByText("descriptionNoMatches")).toBeTruthy();
  expect(screen.queryByText("descriptionFirstRow")).toBeNull();
  expect(screen.queryByLabelText("labelDeleteRow")).toBeNull();
  await user.click(screen.getByText("labelShowAllRows"));
  expect(screen.getByText("Metropolis")).toBeTruthy();
  expect(screen.queryByText("labelSaveView")).toBeNull();
});

it("keeps a negative checkbox answer separate from a missing value and rechecks edited rows", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<DatabaseGrid {...grid} />);
  await user.click(screen.getByText("Gesehen"));
  await user.click(await screen.findByText("labelFilterColumn"));
  const dialog = within(await screen.findByRole("dialog"));
  await user.click(dialog.getByRole("combobox", { name: "labelValue" }));
  await user.click(await screen.findByRole("option", { name: "labelNo" }));
  await user.click(dialog.getByText("labelApply"));
  expect(screen.getByText("Der General")).toBeTruthy();
  expect(screen.queryByText("Sonnenaufgang")).toBeNull();
  const rows = films.rows.map((row) => ({
    ...row,
    values: { ...row.values, seen: true },
  }));
  rerender(<DatabaseGrid {...grid} table={{ ...films, rows }} />);
  expect(screen.getByText("descriptionNoMatches")).toBeTruthy();
  await user.click(screen.getByText("labelFilter"));
  await user.click(screen.getByRole("combobox", { name: "labelCondition" }));
  await user.click(
    await screen.findByRole("option", { name: "filterOperators.isEmpty" }),
  );
  expect(screen.queryByText("labelValue")).toBeNull();
  await user.click(screen.getByText("labelApply"));
  rerender(<DatabaseGrid {...grid} />);
  expect(screen.getByText("Sonnenaufgang")).toBeTruthy();
  expect(screen.queryByText("Der General")).toBeNull();
});

it("filters hidden fields before grouping and drops stale rules after live changes", () => {
  const preferences = {
    group: "genre",
    columns: [{ id: "seen", hidden: true }],
    filters: [
      { columnId: "seen", operator: "equals" as const, value: true },
      { columnId: "removed", operator: "isNotEmpty" as const },
    ],
  };
  const { rerender } = render(
    <DatabaseGrid {...grid} preferences={preferences} />,
  );
  expect(screen.queryByText("Gesehen")).toBeNull();
  expect(screen.getAllByText("Metropolis")).toHaveLength(2);
  expect(screen.queryByText("Der General")).toBeNull();
  const table = {
    ...films,
    columns: films.columns.filter(({ id }) => id !== "seen"),
  };
  rerender(<DatabaseGrid {...grid} table={table} preferences={preferences} />);
  expect(screen.getByText("Der General")).toBeTruthy();
  expect(screen.queryByText("labelFilteredRows")).toBeNull();
  expect(screen.queryByText("labelSaveView")).toBeNull();
});

it("filters links by record and checks a merged time for emptiness without exposing hidden targets", async () => {
  const user = userEvent.setup();
  const hiddenId = crypto.randomUUID();
  const filters = [
    { columnId: "film", operator: "equals" as const, value: hiddenId },
    { columnId: "time", operator: "isNotEmpty" as const },
  ];
  render(<DatabaseGrid {...grid} table={showings} preferences={{ filters }} />);
  const dateHeader = screen.getByRole("columnheader", { name: /Beginn/ });
  expect(within(dateHeader).getByLabelText("labelFiltered")).toBeTruthy();
  await user.click(screen.getByText("labelFilter"));
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByText("labelUnavailable")).toBeTruthy();
  expect(dialog.getByText("Uhrzeit")).toBeTruthy();
  expect(document.body.textContent).not.toContain(hiddenId);
  await user.click(dialog.getByRole("combobox", { name: "labelValue" }));
  await user.click(
    await screen.findByRole("option", { name: "Die Reise zum Mond" }),
  );
  await user.click(
    dialog.getAllByRole("combobox", { name: "labelCondition" })[1]!,
  );
  await user.click(
    await screen.findByRole("option", { name: "filterOperators.gte" }),
  );
  fireEvent.change(dialog.getByLabelText("labelValue", { selector: "input" }), {
    target: { value: "19:30" },
  });
  await user.click(dialog.getByText("labelApply"));
  expect(screen.getByText("Stadtkino")).toBeTruthy();
  expect(screen.queryByText("Metropolis")).toBeNull();
});

it("reconciles column preferences with added, removed and duplicate IDs", () => {
  expect(
    columnLayout(films.columns, [
      { id: "gone", hidden: false },
      { id: "year", hidden: true },
      { id: "year", hidden: false },
    ]),
  ).toEqual([
    { id: "year", hidden: true },
    ...["title", "genre", "rating", "seen"].map((id) => ({
      id,
      hidden: false,
    })),
  ]);
});

it("previews, saves and resets a personal column order and visibility without changing the table", async () => {
  const user = userEvent.setup();
  render(<DatabaseGrid {...grid} canWrite={false} canConfigure={false} />);
  await user.click(screen.getByText("labelView"));
  const dialog = within(await screen.findByRole("dialog"));
  const drag = (canceled: boolean) =>
    act(() =>
      client.onDragEnd({
        canceled,
        operation: {
          source: { id: "title", initialIndex: 0, index: 1 },
          target: { id: "year" },
          canceled,
        },
      }),
    );
  drag(true);
  expect(dialog.getAllByRole("listitem")[0]!.textContent).toContain("Titel");
  drag(false);
  expect(dialog.getAllByRole("listitem")[0]!.textContent).toContain("Jahr");
  await user.click(dialog.getByRole("switch", { name: "Genre" }));
  await user.click(dialog.getByText("labelApply"));
  const headers = () =>
    screen.getAllByRole("columnheader").map((h) => h.textContent);
  expect(headers()).toEqual(["#", "Jahr", "Titel", "Bewertung", "Gesehen"]);
  expect(screen.getAllByRole("row")[1]!.children[1]!.textContent).toContain(
    "1902",
  );
  expect(screen.queryByText("Drama")).toBeNull();
  expect(client.execute).not.toHaveBeenCalled();
  await user.click(screen.getByText("labelSaveView"));
  expect(client.execute).toHaveBeenCalledWith({
    id: `/app/databases/${journal.id}/${films.id}`,
    preferences: expect.objectContaining({
      sort: "none:asc",
      group: "none",
      columns: ["year", "title", "genre", "rating", "seen"].map((id) => ({
        id,
        hidden: id === "genre",
      })),
    }),
  });
  await user.click(screen.getByText("labelReset"));
  expect(headers()).toEqual([
    "#",
    "Titel",
    "Jahr",
    "Genre",
    "Bewertung",
    "Gesehen",
  ]);
});

it("reorders combined columns without losing the underlying time column", async () => {
  const user = userEvent.setup();
  render(<DatabaseGrid {...grid} table={showings} />);
  await user.click(screen.getByText("labelView"));
  const dialog = within(await screen.findByRole("dialog"));
  act(() =>
    client.onDragEnd({
      canceled: false,
      operation: {
        source: { id: "venue", initialIndex: 2, index: 0 },
        target: { id: "film" },
        canceled: false,
      },
    }),
  );
  await user.click(dialog.getByText("labelApply"));
  expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(
    ["#", "Kino", "Film", "Beginn", ""],
  );
  await user.click(screen.getByText("labelSaveView"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({
      preferences: expect.objectContaining({
        columns: ["venue", "film", "time", "day"].map((id) => ({
          id,
          hidden: false,
        })),
      }),
    }),
  );
});

it("keeps all-hidden views recoverable and supports canceling the draft", async () => {
  const user = userEvent.setup();
  const columns = films.columns.map(({ id }) => ({ id, hidden: true }));
  const { rerender } = render(
    <DatabaseGrid {...grid} preferences={{ columns }} />,
  );
  expect(screen.queryByText("labelSaveView")).toBeNull();
  expect(screen.getByText("descriptionAllHidden")).toBeTruthy();
  expect(screen.queryByLabelText("labelDeleteRow")).toBeNull();
  for (const action of ["labelCancel", "labelApply"]) {
    await user.click(screen.getByText("labelView"));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getAllByRole("switch", { checked: false })).toHaveLength(
      columns.length,
    );
    await user.click(dialog.getByText("labelDefaultColumns"));
    await user.click(dialog.getByText(action));
  }
  expect(screen.getByText("Die Reise zum Mond")).toBeTruthy();
  expect(screen.getByText("labelSaveView")).toBeTruthy();
  await user.click(screen.getByText("labelSaveView"));
  rerender(
    <DatabaseGrid
      {...grid}
      preferences={{ columns: columnLayout(films.columns) }}
    />,
  );
  expect(screen.queryByText("labelSaveView")).toBeNull();
  rerender(<DatabaseGrid {...grid} preferences={{ columns }} />);
  expect(screen.getByText("descriptionAllHidden")).toBeTruthy();
});

it("requires a row lock before editing, uses the latest value and saves only the edited cell", async () => {
  const target = {
    databaseId: journal.id,
    tableId: films.id,
    rowId: films.rows[0]!.id,
  };
  const inputLock = { ...target, columnId: "title" };
  render(<DatabaseGrid {...grid} />);
  expect(screen.getAllByLabelText("labelEditCell")).toHaveLength(15);
  fireEvent.click(screen.getAllByLabelText("labelEditCell")[0]!);
  expect(client.execute).toHaveBeenCalledWith(inputLock);
  act(() =>
    client.actionOptionsByAction.get(lockRow).onSuccess({
      input: inputLock,
      data: { value: "Changed elsewhere", lockToken: "token" },
    }),
  );
  const input = await screen.findByDisplayValue("Changed elsewhere");
  fireEvent.change(input, { target: { value: "New value" } });
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith({
    ...target,
    lockToken: "token",
    values: { title: "New value" },
  });
  act(() => client.actionOptionsByAction.get(updateRow).onSuccess());
  expect(screen.queryByRole("dialog")).toBeNull();

  fireEvent.click(screen.getAllByLabelText("labelEditCell")[0]!);
  act(() =>
    client.actionOptionsByAction.get(lockRow).onSuccess({
      input: inputLock,
      data: { value: null, lockToken: "second" },
    }),
  );
  fireEvent.click(await screen.findByText("labelCancel"));
  expect(client.execute).toHaveBeenLastCalledWith({
    ...target,
    lockToken: "second",
  });
});
it("keeps a new row private until submission and creates all its cells in one action", async () => {
  render(<DatabaseGrid {...grid} />);
  fireEvent.click(screen.getByText("labelNewRow"));
  const form = within(await screen.findByRole("dialog"));
  expect(client.execute).not.toHaveBeenCalled();
  expect(
    (form.getByText("labelCreate").closest("button") as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  fireEvent.change(form.getByLabelText("Titel"), {
    target: { value: "Vorschlag" },
  });
  fireEvent.change(form.getByLabelText("Jahr"), { target: { value: "1984" } });
  fireEvent.click(form.getByRole("checkbox", { name: "Drama" }));
  expect(client.execute).not.toHaveBeenCalled();
  fireEvent.click(form.getByText("labelCreate"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    databaseId: journal.id,
    tableId: films.id,
    values: { title: "Vorschlag", year: 1984, genre: ["Drama"] },
  });
  act(() => client.actionOptionsByAction.get(addRow).onSuccess());
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("keeps zero defaults, explicit false and the draft after a rejected creation", async () => {
  const table = {
    ...films,
    columns: [
      { id: "count", name: "Anzahl", type: "number", defaultValue: 0 },
      { id: "seen", name: "Gesehen", type: "checkbox" },
      { id: "length", name: "Laufzeit", type: "duration" },
    ] satisfies DatabaseColumn[],
    rows: [],
  };
  const view = render(<DatabaseGrid {...grid} table={table} />);
  fireEvent.click(screen.getByText("labelNewRow"));
  const form = within(await screen.findByRole("dialog"));
  expect(form.getByDisplayValue("0")).toBeTruthy();
  expect(form.getByText("labelSeconds")).toBeTruthy();
  const checkbox = form.getByRole("checkbox", { name: "Gesehen" });
  fireEvent.click(checkbox);
  fireEvent.click(checkbox);
  fireEvent.change(form.getByLabelText("Laufzeit"), {
    target: { value: "30" },
  });
  fireEvent.click(form.getByText("labelCreate"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    databaseId: journal.id,
    tableId: table.id,
    values: { count: 0, seen: false, length: 30 },
  });
  client.actionErrored = true;
  view.rerender(<DatabaseGrid {...grid} table={table} />);
  expect(form.getByText("errorRow")).toBeTruthy();
  expect(form.getByDisplayValue("30")).toBeTruthy();
  fireEvent.click(form.getByText("labelCancel"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(client.execute).toHaveBeenCalledTimes(1);
});
it("saves a paired date and time together even when displayed separately", async () => {
  render(
    <DatabaseGrid
      {...grid}
      table={showings}
      preferences={{
        columns: [{ id: "day", hidden: false, separateTime: true }],
      }}
    />,
  );
  fireEvent.click(screen.getByText("labelNewRow"));
  const form = within(await screen.findByRole("dialog"));
  fireEvent.change(form.getByLabelText("Beginn"), {
    target: { value: "2026-12-01" },
  });
  fireEvent.click(form.getByText("labelAddTime"));
  fireEvent.change(form.getByLabelText("types.time"), {
    target: { value: "19:30" },
  });
  fireEvent.click(form.getByText("labelCreate"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    databaseId: journal.id,
    tableId: showings.id,
    values: { day: "2026-12-01", time: "19:30" },
  });
});
it("confirms removal of rows and columns separately", async () => {
  render(<DatabaseGrid {...grid} />);
  const target = { databaseId: journal.id, tableId: films.id };
  fireEvent.click(screen.getAllByLabelText("labelDeleteRow")[0]!);
  fireEvent.click(await screen.findByText("labelDelete"));
  expect(client.execute).toHaveBeenCalledWith({
    ...target,
    rowId: films.rows[0]!.id,
  });
  act(() => client.actionOptionsByAction.get(deleteRow).onSuccess());
  fireEvent.click(screen.getByLabelText("labelNewColumn"));
  fireEvent.click(await screen.findByText("labelCancel"));
  await userEvent.click(screen.getByRole("button", { name: "Titel" }));
  await userEvent.click(
    await screen.findByRole("menuitem", { name: "labelEditColumn" }),
  );
  fireEvent.click(await screen.findByText("labelDeleteColumn"));
  fireEvent.click(await screen.findByText("labelDelete"));
  expect(client.execute).toHaveBeenCalledWith({
    ...target,
    columnId: "title",
    expectedColumn: films.columns[0],
  });
  act(() => client.actionOptionsByAction.get(deleteColumn).onSuccess());
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("retains the original column and the draft after a concurrent rename", async () => {
  const view = render(<DatabaseGrid {...grid} />);
  await userEvent.click(screen.getByRole("button", { name: "Titel" }));
  await userEvent.click(
    await screen.findByRole("menuitem", { name: "labelEditColumn" }),
  );
  fireEvent.change(await screen.findByLabelText("labelDescription"), {
    target: { value: "Draft" },
  });
  const table = {
    ...films,
    columns: films.columns.map((column) =>
      column.id === "title" ? { ...column, name: "New title" } : column,
    ),
  };
  view.rerender(<DatabaseGrid {...grid} table={table} />);
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({
      expectedColumn: films.columns[0],
      column: { ...films.columns[0], description: "Draft" },
    }),
  );
  client.actionErrored = true;
  client.validationErrors = {
    expectedColumn: { _errors: ["DATABASE_CHANGED"] },
  };
  view.rerender(<DatabaseGrid {...grid} table={table} />);
  expect(screen.getByDisplayValue("Draft")).toBeTruthy();
  expect(screen.getByText("errorColumnChanged")).toBeTruthy();
  fireEvent.click(screen.getByText("labelDeleteColumn"));
  const dialog = within(await screen.findByRole("alertdialog"));
  expect(dialog.getByText("errorColumnChanged")).toBeTruthy();
});
it("validates number settings and applies currency defaults", async () => {
  const user = userEvent.setup();
  openColumn();
  await user.type(screen.getByLabelText("labelName"), "Price");
  await user.click(screen.getByRole("combobox", { name: "labelColumnType" }));
  await user.click(
    await screen.findByRole("option", { name: "types.currency" }),
  );
  expect(
    (screen.getByLabelText("labelDecimals") as HTMLInputElement).value,
  ).toBe("2");
  fireEvent.change(screen.getByLabelText("numeric.min"), {
    target: { value: "10" },
  });
  fireEvent.change(screen.getByLabelText("numeric.defaultValue"), {
    target: { value: "5" },
  });
  fireEvent.click(screen.getByText("labelSave"));
  expect(screen.getByText("errorColumn")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("numeric.min"), {
    target: { value: "1" },
  });
  fireEvent.change(screen.getByLabelText("labelDescription"), {
    target: { value: "Amount" },
  });
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({
      column: expect.objectContaining({
        type: "currency",
        currency: "EUR",
        fixedDecimals: 2,
        min: 1,
        defaultValue: 5,
        description: "Amount",
      }),
    }),
  );
  await user.click(screen.getByRole("switch", { name: "labelFixed" }));
  expect(screen.queryByLabelText("labelDecimals")).toBeNull();
});
it.each([
  [undefined, false],
  [false, true],
] as const)(
  "can change grouping on a populated year column originally set to %s",
  async (useGrouping, expected) => {
    const user = userEvent.setup();
    openColumn({ ...films.columns[1]!, useGrouping });
    const toggle = screen.getByRole("switch", {
      name: "labelUseGrouping",
      checked: !expected,
    });
    await user.click(toggle);
    await user.click(screen.getByText("labelSave"));
    expect(client.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        column: expect.objectContaining({
          id: "year",
          type: "number",
          min: 1888,
          useGrouping: expected,
        }),
      }),
    );
  },
);

it("prevents duplicate options and keeps the existing column type for populated cells", () => {
  openColumn(films.columns[2]);
  expect((screen.getByRole("combobox") as HTMLButtonElement).disabled).toBe(
    true,
  );
  fireEvent.change(screen.getByLabelText("labelChoices"), {
    target: { value: "red\nred" },
  });
  fireEvent.click(screen.getByText("labelSave"));
  expect(screen.getByText("errorChoices")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("labelChoices"), {
    target: { value: "red\nblue" },
  });
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({
      column: expect.objectContaining({ options: ["red", "blue"] }),
    }),
  );
});
it.each([
  ["number", "-1", -1],
  ["duration", "120", 120],
  ["phone", "+43 123", "+43 123"],
  ["email", "me@example.com", "me@example.com"],
  ["url", "https://example.com", "https://example.com"],
  ["date", "2026-03-30", "2026-03-30"],
  ["time", "00:45", "00:45"],
  ["markdown", "**Test**", "**Test**"],
  ["percent", "12.5", 12.5],
] as const)("saves %s values using the shared type", (type, text, expected) => {
  openCell(type);
  fireEvent.change(
    screen.getByLabelText(type === "duration" ? "labelSeconds" : "labelValue"),
    { target: { value: text } },
  );
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({ values: { test: expected } }),
  );
});
it("conceals the ID of an inaccessible linked row in the grid, grouping and editor", async () => {
  const user = userEvent.setup();
  const hiddenId = "05954fc7-8eba-45ea-9fd8-23380faaebc2";
  render(
    <DatabaseGrid
      {...grid}
      preferences={{ group: "film" }}
      table={{
        ...reviews,
        rows: [{ id: "review", values: { film: hiddenId } }],
      }}
    />,
  );
  expect(screen.getAllByText("labelUnavailable")).toHaveLength(2);
  expect(document.body.textContent).not.toContain(hiddenId);
  cleanup();
  openCell("link", hiddenId, { targetTableId: films.id });
  const select = screen.getByRole("combobox");
  expect(within(select).getByText("labelUnavailable")).toBeTruthy();
  await user.click(select);
  expect(document.body.textContent).not.toContain(hiddenId);
  await user.click(await screen.findByRole("option", { name: "Metropolis" }));
  await user.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({ values: { test: films.rows[1]!.id } }),
  );
});
it("edits choices, checkboxes and linked records", async () => {
  const user = userEvent.setup();
  openCell("select", ["Blue"], { multiple: true, options: ["Blue", "Green"] });
  await user.click(screen.getByText("Blue"));
  await user.click(screen.getByText("Green"));
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({ values: { test: ["Green"] } }),
  );
  cleanup();
  openCell("checkbox");
  await user.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({ values: { test: true } }),
  );
  cleanup();
  openCell("link", null, { targetTableId: films.id });
  await user.click(screen.getByRole("combobox"));
  await user.click(await screen.findByRole("option", { name: "Metropolis" }));
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({ values: { test: films.rows[1]!.id } }),
  );
});
it("renews the lease during editing and surfaces a lost lease", () => {
  vi.useFakeTimers();
  openCell("rating", 3.5, { halfStars: true });
  act(() => vi.advanceTimersByTime(20000));
  expect(client.execute).toHaveBeenCalledWith({
    databaseId: journal.id,
    tableId: films.id,
    rowId: films.rows[0]!.id,
    lockToken: "lease",
    columnId: "test",
  });
  cleanup();
  client.actionErrored = true;
  openCell("rating");
  expect(screen.getByText("errorLease")).toBeTruthy();
  expect(screen.getByText("errorCell")).toBeTruthy();
  expect(
    (screen.getByRole("button", { name: "labelSave" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
});
it("checks file constraints, uploads binary content and removes the attachment from the draft", async () => {
  const file = new File(["data"], "image.jpg", { type: "image/jpeg" });
  const descriptor = {
    path: "path",
    name: file.name,
    size: 4,
    type: file.type,
  };
  vi.mocked(fetch).mockResolvedValueOnce(Response.json(descriptor));
  openCell("attachment", null, { imagesOnly: true, multiple: true });
  const input = screen.getByLabelText("labelAttachments");
  fireEvent.change(input, {
    target: { files: [new File(["binary"], "file.bin")] },
  });
  await screen.findByText("errorUpload");
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { files: [file] } });
  await screen.findByText("image.jpg");
  expect(screen.queryByRole("link")).toBeNull();
  await waitFor(() => expect(screen.queryByText("errorUpload")).toBeNull());
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledWith(
    expect.objectContaining({ values: { test: [descriptor] } }),
  );
  fireEvent.click(screen.getByLabelText("labelRemoveAttachment"));
  expect(screen.queryByRole("link")).toBeNull();
});
it("configures attachment types, half stars, and record links within the current database", async () => {
  const user = userEvent.setup();
  const { onClose } = openColumn();
  const choose = async (key: string, label: string) => {
    await user.click(screen.getByRole("combobox", { name: key }));
    await user.click(await screen.findByRole("option", { name: label }));
  };
  await user.type(screen.getByLabelText("labelName"), "Extras");
  await choose("labelColumnType", "types.attachment");
  await user.click(
    screen.getByRole("switch", { name: "labelMultipleAttachments" }),
  );
  await user.click(screen.getByRole("switch", { name: "labelImagesOnly" }));
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({
      column: expect.objectContaining({
        imagesOnly: true,
        multiple: true,
        type: "attachment",
      }),
    }),
  );
  await choose("labelColumnType", "types.rating");
  await user.click(screen.getByRole("switch", { name: "labelHalfStars" }));
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({
      column: expect.objectContaining({ halfStars: true, type: "rating" }),
    }),
  );
  await choose("labelColumnType", "types.link");
  await choose("labelTargetTable", films.name);
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({
      column: expect.objectContaining({
        targetTableId: films.id,
        type: "link",
      }),
    }),
  );
  await user.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalled();
});
it("can switch currency and fixed precision, clear constraints and change the display unit", async () => {
  const user = userEvent.setup();
  openColumn({ type: "currency", name: "Betrag", id: "price", min: 0 });
  await user.click(screen.getByRole("combobox", { name: "labelCurrency" }));
  await user.click(await screen.findByRole("option", { name: "USD" }));
  await user.click(screen.getByRole("combobox", { name: "labelScale" }));
  await user.click(await screen.findByRole("option", { name: "scale.3" }));
  await user.click(screen.getByRole("switch", { name: "labelFixed" }));
  fireEvent.change(screen.getByLabelText("labelDecimals"), {
    target: { value: "1" },
  });
  fireEvent.change(screen.getByLabelText("numeric.min"), {
    target: { value: "" },
  });
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({
      column: expect.objectContaining({
        currency: "USD",
        fixedDecimals: 1,
        scale: 3,
        min: undefined,
      }),
    }),
  );
});
it("lets people clear existing numbers and single choices and adjust half stars", async () => {
  const user = userEvent.setup();
  openCell("currency", 3500, { scale: 3 });
  expect(screen.getByText("descriptionUnscaled")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("labelValue"), {
    target: { value: "" },
  });
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({ values: { test: null } }),
  );
  cleanup();
  openCell("select", "Blue", { options: ["Blue", "Green"] });
  await user.click(screen.getByRole("combobox"));
  await user.click(await screen.findByRole("option", { name: "labelEmpty" }));
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({ values: { test: null } }),
  );
  cleanup();
  const { onClose } = openCell("rating", 3.5, { halfStars: true });
  const selected = screen.getByRole("radio", { checked: true });
  expect(selected.getAttribute("value")).toBe("3.5");
  selected.focus();
  await user.keyboard("{ArrowRight}");
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith(
    expect.objectContaining({ values: { test: 4 } }),
  );
  await user.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalledWith(false);
});
it.each([true, false])(
  "selects visible stars and resets to zero (half stars %s)",
  async (halfStars) => {
    const user = userEvent.setup();
    openCell("rating", 2, { halfStars });
    const choices = screen.getAllByRole("radio");
    expect(choices).toHaveLength(halfStars ? 10 : 5);
    expect(screen.queryByRole("slider")).toBeNull();
    const fourth = choices[halfStars ? 6 : 3]!;
    await user.hover(fourth);
    expect(
      screen.getByRole("radio", { checked: true }).getAttribute("value"),
    ).toBe("2");
    await user.click(fourth);
    await user.unhover(fourth);
    expect(screen.getByRole("radio", { checked: true })).toBe(fourth);
    fireEvent.click(screen.getByText("labelSave"));
    expect(client.execute).toHaveBeenLastCalledWith(
      expect.objectContaining({ values: { test: halfStars ? 3.5 : 4 } }),
    );
    await user.click(screen.getByRole("button", { name: "labelReset" }));
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    fireEvent.click(screen.getByText("labelSave"));
    expect(client.execute).toHaveBeenLastCalledWith(
      expect.objectContaining({ values: { test: 0 } }),
    );
  },
);

it("only links saved attachments, rejects excess files and preserves the previous attachment on upload failure", async () => {
  const old = { name: "notes.txt", path: "abc", type: "text/plain", size: 5 };
  const column = { id: "test", name: "Notes", type: "attachment" as const };
  const table = {
    ...films,
    columns: [
      column,
      {
        id: "status",
        type: "select" as const,
        name: "Status",
        options: ["Done"],
      },
    ],
    rows: [{ id: "file", values: { test: [old], status: "Done" } }],
  };
  render(<DatabaseGrid {...grid} table={table} />);
  expect(screen.getByRole("link").getAttribute("href")).toContain(
    "/attachments?path=abc",
  );
  expect(screen.getByText("Done")).toBeTruthy();
  cleanup();
  openCell("attachment", [old]);
  expect(screen.getByRole("link").getAttribute("href")).toContain(
    "/attachments?path=abc",
  );
  const file = new File(["data"], "draft.txt");
  const input = screen.getByLabelText("labelAttachments");
  fireEvent.change(input, { target: { files: [file, file] } });
  await screen.findByText("errorUpload");
  expect(fetch).not.toHaveBeenCalled();
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 500 }));
  await act(async () => fireEvent.change(input, { target: { files: [file] } }));
  expect(screen.getByText("errorUpload")).toBeTruthy();
  expect(screen.getByText("notes.txt")).toBeTruthy();
  await act(async () => fireEvent.change(input, { target: { files: [file] } }));
  expect(screen.getByText("errorUpload")).toBeTruthy();
  expect(screen.getByText("notes.txt")).toBeTruthy();
});
it("distinguishes empty views, pending and failed mutations, and keeps failed removal dialogs usable", async () => {
  const table = { ...films, rows: [] };
  const result = render(
    <DatabaseGrid {...grid} table={{ ...table, columns: [] }} />,
  );
  expect(screen.getByText("descriptionFirstColumn")).toBeTruthy();
  result.rerender(<DatabaseGrid {...grid} table={table} />);
  const width = table.columns.length + 1;
  const headers = screen.getAllByRole("columnheader");
  expect(headers).toHaveLength(width + 1);
  expect(within(headers[width]!).getByLabelText("labelNewColumn")).toBeTruthy();
  expect(screen.getByText("descriptionFirstRow").closest("td")?.colSpan).toBe(
    width + 1,
  );
  result.rerender(
    <DatabaseGrid
      {...grid}
      canConfigure={false}
      canWrite={false}
      table={table}
    />,
  );
  expect(screen.getAllByRole("columnheader")).toHaveLength(width);
  expect(screen.getByText("descriptionEmptyTable").closest("td")?.colSpan).toBe(
    width,
  );
  client.pending = true;
  result.rerender(<DatabaseGrid {...grid} />);
  expect((screen.getByText("labelNewRow") as HTMLButtonElement).disabled).toBe(
    true,
  );
  client.pending = false;
  client.actionErrored = true;
  result.rerender(<DatabaseGrid {...grid} />);
  fireEvent.click(screen.getByText("labelNewRow"));
  expect(await screen.findByText("errorRow")).toBeTruthy();
  fireEvent.click(screen.getByText("labelCancel"));
  expect(client.execute).not.toHaveBeenCalled();
  fireEvent.click(screen.getAllByLabelText("labelDeleteRow")[0]!);
  expect(await screen.findByText("errorDeleteRow")).toBeTruthy();
  fireEvent.click(screen.getByText("labelCancel"));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  cleanup();
  render(<DatabaseView {...grid} />, { wrapper: SidebarProvider });
  await chooseNewTable();
  expect(await screen.findByText("errorTable")).toBeTruthy();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Titel" }));
  await userEvent.click(
    await screen.findByRole("menuitem", { name: "labelEditColumn" }),
  );
  expect(await screen.findByText("errorColumn")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("labelName"), {
    target: { value: "Changed" },
  });
  expect(client.reset).toHaveBeenCalled();
  fireEvent.click(screen.getByText("labelDeleteColumn"));
  expect(await screen.findByText("errorDeleteColumn")).toBeTruthy();
});
it("releases leases when the column disappeared or the user navigates away mid-edit", () => {
  const target = {
    databaseId: journal.id,
    tableId: films.id,
    rowId: films.rows[0]!.id,
  };
  const result = render(<DatabaseGrid {...grid} />);
  const options = client.actionOptionsByAction.get(lockRow);
  act(() =>
    options.onSuccess({
      input: { ...target, columnId: "deleted" },
      data: { value: null, lockToken: "stale" },
    }),
  );
  expect(client.execute).toHaveBeenCalledWith({
    ...target,
    lockToken: "stale",
  });
  act(() =>
    options.onSuccess({
      input: { ...target, columnId: "year" },
      data: { value: 1926, lockToken: "new" },
    }),
  );
  result.unmount();
  expect(client.execute).toHaveBeenLastCalledWith({
    ...target,
    lockToken: "new",
  });
});

it("creates an owner filter in a new table without submitting the outer form or accepting an empty rule", async () => {
  const user = userEvent.setup();
  render(<DatabaseView {...grid} />, { wrapper: SidebarProvider });
  await chooseNewTable(user);
  const outer = within(await screen.findByRole("dialog"));
  await user.type(outer.getByLabelText("labelName"), "Office");
  await chooseAccess(user, "editorRead", "filter");
  const modal = within(
    await screen.findByRole("dialog", { name: "labelEditAccessFilter" }),
  );
  expect(modal.getByText("labelOwner")).toBeTruthy();
  expect(modal.getByText("filterOperators.isCurrentUser")).toBeTruthy();
  expect(modal.queryByLabelText("labelValue")).toBeNull();
  await user.click(modal.getByText("labelClearFilters"));
  expect(
    (modal.getByRole("button", { name: "labelApply" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  await user.click(modal.getByText("labelAddCondition"));
  await user.click(modal.getByText("labelApply"));
  expect(client.execute).not.toHaveBeenCalled();
  expect(outer.getByText("descriptionRestrictedHistory")).toBeTruthy();
  await user.click(outer.getByText("labelCreate"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    name: "Office",
    databaseId: journal.id,
    rowAccess: {
      editorRead: {
        mode: "filter",
        filters: [{ columnId: "$owner", operator: "isCurrentUser" }],
      },
      userRead: { mode: "all" },
      editorWrite: { mode: "all" },
    },
  });
});

it("edits a role filter with current-account and nested comparisons independently of personal filters", async () => {
  const user = userEvent.setup();
  render(<DatabaseGrid {...grid} table={teamNotes} />);
  await user.click(screen.getByText("labelRowAccess"));
  const outer = within(await screen.findByRole("dialog"));
  await user.click(outer.getByLabelText("labelEditAccessFilter"));
  const modal = within(
    await screen.findByRole("dialog", { name: "labelEditAccessFilter" }),
  );
  expect(modal.getByRole("status").textContent).toBe("1 labelOr 2");
  await user.click(modal.getByText("labelAddCondition"));
  await user.click(
    modal.getAllByRole("combobox", { name: "labelCondition" })[2]!,
  );
  await user.click(
    await screen.findByRole("option", {
      name: "filterOperators.isNotCurrentUser",
    }),
  );
  await user.click(modal.getByText("labelParentheses"));
  await user.click(await screen.findByText("labelAddGroup"));
  expect(modal.getByRole("status").textContent).toBe(
    "(1 labelOr 2 labelAnd 3)",
  );
  await user.click(modal.getByText("labelApply"));
  expect(client.execute).not.toHaveBeenCalled();
  await user.click(outer.getByRole("checkbox", { name: "labelConfirmWrites" }));
  await user.click(outer.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    databaseId: journal.id,
    tableId: teamNotes.id,
    rowAccess: {
      ...teamNotes.rowAccess,
      editorWrite: {
        mode: "filter",
        filters: [
          { columnId: "$owner", operator: "isCurrentUser", open: 1 },
          {
            columnId: "topic",
            operator: "equals",
            value: "Planung",
            join: "or",
          },
          { columnId: "topic", operator: "isNotCurrentUser", close: 1 },
        ],
      },
    },
  });
});

it("applies write rules per row and validates the edited values without restricting admins", async () => {
  const props = { ...grid, table: teamNotes, canConfigure: false };
  const { rerender } = render(<DatabaseGrid {...props} />);
  const editable = () => screen.getAllByLabelText("labelEditCell");
  expect(editable()).toHaveLength(4);
  expect(screen.getAllByLabelText("labelDeleteRow")).toHaveLength(2);
  expect(
    within(screen.getByText("Archiv").closest("tr")!).queryByRole("button"),
  ).toBeNull();
  fireEvent.click(editable()[2]!);
  const input = client.execute.mock.lastCall![0];
  expect(input.rowId).toBe("plan");
  act(() =>
    client.actionOptionsByAction
      .get(lockRow)
      .onSuccess({ input, data: { value: "Planung", lockToken: "lease" } }),
  );
  const field = await screen.findByDisplayValue("Planung");
  fireEvent.change(field, { target: { value: "Archiv" } });
  expect(screen.getByText("errorRowRule")).toBeTruthy();
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenCalledTimes(1);
  fireEvent.change(field, { target: { value: "PLANUNG" } });
  expect(screen.queryByText("errorRowRule")).toBeNull();
  fireEvent.click(screen.getByText("labelSave"));
  expect(client.execute).toHaveBeenLastCalledWith({
    databaseId: journal.id,
    tableId: teamNotes.id,
    rowId: "plan",
    lockToken: "lease",
    values: { topic: "PLANUNG" },
  });
  act(() => client.actionOptionsByAction.get(updateRow).onSuccess());
  rerender(<DatabaseGrid {...props} canConfigure />);
  expect(editable()).toHaveLength(6);
  rerender(<DatabaseGrid {...props} canWrite={false} />);
  expect(screen.queryByLabelText("labelEditCell")).toBeNull();
  expect(screen.queryByText("labelNewRow")).toBeNull();
});

it("checks creation against read and write rules including the new owner and hidden defaults", async () => {
  const table: DatabaseTable = {
    ...teamNotes,
    columns: [
      ...teamNotes.columns,
      { id: "version", name: "Version", type: "number", defaultValue: 1 },
    ],
    rowAccess: {
      userRead: { mode: "none" },
      editorRead: {
        mode: "filter",
        filters: [{ columnId: "topic", operator: "equals", value: "Planung" }],
      },
      editorWrite: {
        mode: "filter",
        filters: [
          { columnId: "$owner", operator: "isCurrentUser" },
          { columnId: "version", operator: "equals", value: 1 },
        ],
      },
    },
  };
  render(
    <DatabaseGrid
      {...grid}
      table={table}
      canConfigure={false}
      preferences={{ columns: [{ id: "version", hidden: true }] }}
    />,
  );
  expect(screen.queryByLabelText("labelEditCell")).toBeNull();
  fireEvent.click(screen.getByText("labelNewRow"));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Thema"), {
    target: { value: "Archiv" },
  });
  expect(dialog.getByText("errorRowRule")).toBeTruthy();
  fireEvent.click(dialog.getByText("labelCreate"));
  expect(client.execute).not.toHaveBeenCalled();
  fireEvent.change(dialog.getByLabelText("Thema"), {
    target: { value: "Planung" },
  });
  expect(dialog.queryByText("errorRowRule")).toBeNull();
  fireEvent.click(dialog.getByText("labelCreate"));
  expect(client.execute).toHaveBeenCalledExactlyOnceWith({
    databaseId: journal.id,
    tableId: teamNotes.id,
    values: { topic: "Planung" },
  });
});

it("closes stale prompts and releases the lease when refreshed values leave the editor write scope", async () => {
  const props = { ...grid, table: teamNotes, canConfigure: false };
  const removed = {
    ...teamNotes,
    rows: teamNotes.rows.filter(({ id }) => id !== "plan"),
  };
  const result = render(<DatabaseGrid {...props} />);
  fireEvent.click(screen.getAllByLabelText("labelDeleteRow")[1]!);
  expect(await screen.findByRole("alertdialog")).toBeTruthy();
  result.rerender(<DatabaseGrid {...props} table={removed} />);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  result.rerender(<DatabaseGrid {...props} />);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  fireEvent.click(screen.getAllByLabelText("labelEditCell")[2]!);
  const input = client.execute.mock.lastCall![0];
  act(() =>
    client.actionOptionsByAction
      .get(lockRow)
      .onSuccess({ input, data: { value: "Planung", lockToken: "lease" } }),
  );
  expect(await screen.findByDisplayValue("Planung")).toBeTruthy();
  result.rerender(<DatabaseGrid {...props} table={removed} />);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(client.execute).toHaveBeenLastCalledWith({
    databaseId: journal.id,
    tableId: teamNotes.id,
    rowId: "plan",
    lockToken: "lease",
  });
});

describe("shared table views", () => {
  const props = { ...grid, database: planningDatabase, viewId: "board" };
  const target = { databaseId: planningDatabase.id, tableId: planning.id };
  const renderView = (overrides: Partial<typeof props> = {}) =>
    render(<DatabaseView {...props} {...overrides} />, {
      wrapper: SidebarProvider,
    });
  async function choose(
    user: ReturnType<typeof userEvent.setup>,
    label: string,
    name: string,
  ) {
    await user.click(screen.getByRole("combobox", { name: "views." + label }));
    await user.click(await screen.findByRole("option", { name }));
  }
  it("creates a view using only eligible fields on the selected source and navigates after success", async () => {
    const user = userEvent.setup();
    renderView({ viewId: "" });
    await user.click(screen.getByLabelText("views.labelAdd"));
    await user.click(
      await screen.findByRole("menuitem", { name: "views.labelNew" }),
    );
    const dialog = within(await screen.findByRole("dialog"));
    await user.type(dialog.getByLabelText("labelName"), "Filmstatus");
    expect(dialog.getByText("views.errorDuplicate")).toBeTruthy();
    await user.type(dialog.getByLabelText("labelName"), " 2");
    const submit = dialog.getByRole("button", {
      name: "labelCreate",
    }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    await choose(user, "labelDate", "Beginn");
    expect(submit.disabled).toBe(false);
    await choose(user, "labelKind", "views.gantt");
    expect(submit.disabled).toBe(true);
    expect(dialog.queryByLabelText("views.labelPredecessor")).toBeNull();
    await choose(user, "labelEnd", "Spielzeit");
    await choose(user, "labelProgress", "Fortschritt");
    await choose(user, "labelTitle", "Titel");
    expect(submit.disabled).toBe(false);
    await choose(user, "labelSource", "Kritik");
    expect(dialog.getByText("views.descriptionRange")).toBeTruthy();
    await choose(user, "labelKind", "views.kanban");
    await choose(user, "labelGroup", "Film");
    expect(submit.disabled).toBe(false);
    await choose(user, "labelSource", "Filmprogramm");
    expect(submit.disabled).toBe(true);
    await user.click(
      dialog.getByRole("combobox", { name: "views.labelGroup" }),
    );
    expect(screen.queryByRole("option", { name: "Genre" })).toBeNull();
    await user.click(await screen.findByRole("option", { name: "Status" }));
    await user.click(submit);
    const input = {
      ...target,
      view: { kind: "kanban", name: "Filmstatus 2", groupColumnId: "status" },
    };
    expect(client.execute).toHaveBeenCalledExactlyOnceWith(input);
    expect(client.push).not.toHaveBeenCalled();
    act(() =>
      client.actionOptionsByAction
        .get(saveDatabaseView)
        .onSuccess({ data: { id: "next" }, input }),
    );
    expect(client.push).toHaveBeenCalledWith(
      `/app/databases/${target.databaseId}?table=${target.tableId}&view=next`,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it.each(["add", "remove", "repair"])(
    "offers only same-table links to %s the Gantt predecessor",
    async (mode) => {
      const user = userEvent.setup();
      const { id, ...gantt } = planning.views![3]!;
      const linked = { ...gantt, predecessorColumnId: "previous" };
      const expectedView = { id, ...(mode === "add" ? gantt : linked) };
      const table: DatabaseTable = {
        ...planning,
        columns:
          mode === "repair"
            ? planning.columns
            : [
                ...planning.columns,
                {
                  id: "previous",
                  type: "link",
                  name: "Vorfilm",
                  targetTableId: planning.id,
                },
                {
                  id: "review",
                  type: "link",
                  name: "Rezension",
                  targetTableId: reviews.id,
                },
              ],
        views: [expectedView],
      };
      renderView({
        database: { ...planningDatabase, tables: [table, reviews] },
        viewId: id,
      });
      if (mode === "repair")
        expect(screen.getByText("views.descriptionRepair")).toBeTruthy();
      else expect(screen.queryByText("views.descriptionRepair")).toBeNull();
      await user.click(screen.getByText("views.labelEdit"));
      const selector = screen.getByRole("combobox", {
        name: "views.labelPredecessor",
      });
      if (mode === "add")
        expect(selector.textContent).toContain("views.labelNoPredecessor");
      if (mode === "remove") expect(selector.textContent).toContain("Vorfilm");
      await user.click(selector);
      const choice = await screen.findByRole("option", {
        name: mode === "add" ? "Vorfilm" : "views.labelNoPredecessor",
      });
      expect(screen.queryByRole("option", { name: "Rezension" })).toBeNull();
      await user.click(choice);
      await user.click(screen.getByRole("button", { name: "labelSave" }));
      expect(client.execute).toHaveBeenCalledExactlyOnceWith({
        ...target,
        expectedView,
        view: mode === "add" ? linked : gantt,
      });
    },
  );
  it("keeps the original view while repairing a deleted progress column", async () => {
    const user = userEvent.setup();
    const table = {
      ...planning,
      columns: planning.columns.filter((c) => c.id !== "progress"),
    };
    renderView({
      database: { ...planningDatabase, tables: [table] },
      viewId: "gantt",
    });
    expect(screen.getByText("views.descriptionRepair")).toBeTruthy();
    await user.click(screen.getByText("views.labelEdit"));
    const submit = screen.getByRole("button", {
      name: "labelSave",
    }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    await choose(user, "labelProgress", "views.labelNone");
    await user.click(submit);
    expect(client.execute).toHaveBeenCalledWith({
      ...target,
      expectedView: planning.views![3],
      view: {
        name: "Ablauf",
        kind: "gantt",
        startColumnId: "day",
        endColumnId: "duration",
      },
    });
  });
  it("links views to their source and only deletes the reviewed definition after confirmation", async () => {
    const user = userEvent.setup();
    renderView();
    expect(
      screen
        .getByRole("button", { name: "Vorstellungen" })
        .getAttribute("href"),
    ).toBe(
      `/app/databases/${target.databaseId}?table=${target.tableId}&view=dates`,
    );
    expect(
      screen
        .getByRole("button", { name: "Filmstatus" })
        .getAttribute("aria-current"),
    ).toBe("page");
    await user.click(screen.getByLabelText("views.labelDelete"));
    expect(client.execute).not.toHaveBeenCalled();
    await user.click(
      within(await screen.findByRole("alertdialog")).getByText("labelDelete"),
    );
    expect(client.execute).toHaveBeenCalledWith({
      ...target,
      expectedView: planning.views![0],
    });
    act(() => client.actionOptionsByAction.get(deleteDatabaseView).onSuccess());
    expect(client.replace).toHaveBeenCalledWith(
      `/app/databases/${target.databaseId}?table=${target.tableId}`,
    );
  });
  const lane = (name: string) => screen.getByRole("region", { name });
  const moon = "Die Reise zum Mond";
  const first = planning.rows[0]!;
  const record = { ...target, rowId: first.id };
  const lease = { ...record, lockToken: "lease" };
  const single = {
    ...planningDatabase,
    tables: [{ ...planning, rows: [first] }],
  };
  function editRecord(values = first.values) {
    fireEvent.click(screen.getByText(moon));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByText("labelEditRow"));
    expect(client.execute).toHaveBeenCalledExactlyOnceWith(record);
    act(() =>
      client.actionOptionsByAction.get(lockRow).onSuccess({
        input: record,
        data: { lockToken: lease.lockToken, values },
      }),
    );
    return dialog;
  }
  it.each(["board", "dates", "timeline", "gantt"])(
    "opens all columns from %s with read-only access and no lock",
    async (viewId) => {
      renderView({
        viewId,
        database: single,
        canWrite: false,
        canConfigure: false,
      });
      fireEvent.click(screen.getByText(moon));
      const dialog = within(await screen.findByRole("dialog"));
      for (const column of planning.columns)
        expect(dialog.getByText(column.name)).toBeTruthy();
      expect(dialog.getByText("Science-Fiction")).toBeTruthy();
      expect(dialog.getByText("labelEmpty")).toBeTruthy();
      expect(dialog.queryByText("labelEditRow")).toBeNull();
      expect(
        dialog.queryByRole("button", { name: "labelDeleteRow" }),
      ).toBeNull();
      fireEvent.click(dialog.getByText("labelClose"));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(client.execute).not.toHaveBeenCalled();
    },
  );
  it("opens a locked record from the Gantt bar without exposing edit controls", async () => {
    renderView({ viewId: "gantt" });
    const locked = screen.getByText("Metropolis").closest("tr")!;
    fireEvent.click(
      within(locked).getByRole("button", { name: "views.labelOpen" }),
    );
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText("labelLocked")).toBeTruthy();
    expect(dialog.getByText("1927")).toBeTruthy();
    expect(dialog.queryByText("labelEditRow")).toBeNull();
    expect(dialog.queryByRole("button", { name: "labelDeleteRow" })).toBeNull();
    expect(client.execute).not.toHaveBeenCalled();
  });
  it.each(["board", "dates", "timeline", "gantt"])(
    "lets an editor delete the source row from %s only after confirmation",
    (viewId) => {
      renderView({ viewId, database: single, canConfigure: false });
      fireEvent.click(screen.getByText(moon));
      const dialog = within(screen.getByRole("dialog"));
      fireEvent.click(dialog.getByRole("button", { name: "labelDeleteRow" }));
      const prompt = within(
        screen.getByRole("alertdialog", { name: "labelDeleteRow" }),
      );
      expect(prompt.getByText("descriptionDeleteRow")).toBeTruthy();
      expect(client.execute).not.toHaveBeenCalled();
      fireEvent.click(prompt.getByText("labelDelete"));
      expect(client.execute).toHaveBeenCalledExactlyOnceWith(record);
      act(() => client.actionOptionsByAction.get(deleteRow).onSuccess());
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );
  it("keeps the card open on cancellation or failure and blocks duplicate deletion", () => {
    const { rerender } = renderView();
    fireEvent.click(screen.getByText("Der General"));
    const dialog = screen.getByRole("dialog");
    const remove = within(dialog).getByRole("button", {
      name: "labelDeleteRow",
    });
    fireEvent.click(remove);
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByText("labelCancel"),
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("dialog")).toBe(dialog);
    expect(client.execute).not.toHaveBeenCalled();
    fireEvent.click(remove);
    const prompt = within(screen.getByRole("alertdialog"));
    const confirm = prompt.getByRole("button", { name: "labelDelete" });
    fireEvent.click(confirm);
    client.pending = true;
    rerender(<DatabaseView {...props} />);
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(confirm);
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      ...target,
      rowId: planning.rows[2]!.id,
    });
    client.pending = false;
    client.actionErrored = true;
    rerender(<DatabaseView {...props} />);
    expect(prompt.getByText("errorDeleteRow")).toBeTruthy();
    expect((confirm as HTMLButtonElement).disabled).toBe(false);
  });
  it.each([
    ["the editor loses write access", { canWrite: false }],
    ["another editor locks the row", { lock: planning.rows[1]!.lock }],
  ] as const)("discards a stale confirmation when %s", (_, change) => {
    const { rerender } = renderView({ canConfigure: false });
    fireEvent.click(screen.getByText(moon));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "labelDeleteRow" }),
    );
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    const restricted = {
      ...planningDatabase,
      tables: [{ ...planning, rows: [{ ...first, ...change }] }],
    };
    rerender(
      <DatabaseView {...props} canConfigure={false} database={restricted} />,
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(
      within(dialog).queryByRole("button", { name: "labelDeleteRow" }),
    ).toBeNull();
    rerender(<DatabaseView {...props} canConfigure={false} />);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(client.execute).not.toHaveBeenCalled();
  });
  it("edits a calendar record from its locked snapshot and saves only the changes together", () => {
    renderView({ database: single, viewId: "dates" });
    const dialog = editRecord({ ...first.values, title: "Premiere" });
    const title = dialog.getByLabelText("Titel");
    expect((title as HTMLInputElement).value).toBe("Premiere");
    const save = dialog.getByText("labelSave").closest("button")!;
    expect(save.disabled).toBe(true);
    fireEvent.change(title, { target: { value: "Vorpremiere" } });
    expect(save.disabled).toBe(false);
    fireEvent.change(title, { target: { value: "Premiere" } });
    expect(save.disabled).toBe(true);
    fireEvent.change(title, { target: { value: "Vorpremiere" } });
    fireEvent.change(dialog.getByLabelText("Beginn"), {
      target: { value: "2026-04-02" },
    });
    fireEvent.change(dialog.getByLabelText("Uhrzeit"), {
      target: { value: "" },
    });
    fireEvent.click(save);
    expect(client.execute).toHaveBeenLastCalledWith({
      ...lease,
      values: { title: "Vorpremiere", day: "2026-04-02", time: null },
    });
    act(() => client.actionOptionsByAction.get(updateRow).onSuccess());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(client.execute).toHaveBeenCalledTimes(2);
  });
  it("preserves a draft on refresh, blocks stale columns, and releases on cancel", () => {
    const { rerender } = renderView();
    const dialog = editRecord();
    fireEvent.change(dialog.getByLabelText("Titel"), {
      target: { value: "Entwurf" },
    });
    const database = {
      ...planningDatabase,
      tables: [{ ...planning, columns: planning.columns.slice(0, -1) }],
    };
    rerender(<DatabaseView {...props} database={database} />);
    expect(dialog.getByDisplayValue("Entwurf")).toBeTruthy();
    expect(dialog.getByText("errorRowColumnChanged")).toBeTruthy();
    fireEvent.click(dialog.getByText("labelSave"));
    expect(client.execute).toHaveBeenCalledTimes(1);
    fireEvent.click(dialog.getByText("labelCancel"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(client.execute).toHaveBeenLastCalledWith(lease);
  });
  it.each([true, false])(
    "restores a card draft after a connection loss and checks for conflicts (changed=%s)",
    async (changed) => {
      render(<DatabaseView {...props} revision={initialRevision} />, {
        wrapper: SidebarProvider,
      });
      latestRoom().receive(initialRevision);
      const dialog = editRecord();
      fireEvent.change(dialog.getByLabelText("Titel"), {
        target: { value: "Mein Entwurf" },
      });
      const room = interruptDraft("a lost connection");
      client.execute.mockResolvedValueOnce({
        data: {
          lockToken: "new",
          values: changed
            ? { ...first.values, title: "Changed" }
            : first.values,
        },
      });
      room.receive(initialRevision);
      const form = within(await screen.findByRole("dialog"));
      await waitFor(() =>
        expect(form.queryByText("descriptionCheckingLease")).toBeNull(),
      );
      expect(client.execute).toHaveBeenLastCalledWith({
        ...lease,
        resumeAs: grid.userId,
      });
      expect(form.getByDisplayValue("Mein Entwurf")).toBeTruthy();
      expect(!!form.queryByText("errorRowConflict")).toBe(changed);
      const save = form.getByText("labelSave").closest("button")!;
      expect(save.disabled).toBe(changed);
      if (changed) fireEvent.click(form.getByText("labelCancel"));
      else fireEvent.click(save);
      expect(client.execute).toHaveBeenLastCalledWith({
        ...record,
        lockToken: "new",
        ...(!changed && { values: { title: "Mein Entwurf" } }),
      });
    },
  );
  it("follows refreshed values in the open card and drops the editor when write access is revoked", () => {
    const { rerender } = renderView({ canConfigure: false });
    const dialog = editRecord();
    const database = {
      ...planningDatabase,
      tables: [
        {
          ...planning,
          rows: [
            {
              ...first,
              canWrite: false,
              values: { ...first.values, year: 1903 },
            },
          ],
        },
      ],
    };
    rerender(
      <DatabaseView {...props} canConfigure={false} database={database} />,
    );
    expect(dialog.getByText("1903")).toBeTruthy();
    expect(dialog.queryByText("labelEditRow")).toBeNull();
    expect(dialog.queryByText("labelSave")).toBeNull();
    expect(client.execute).toHaveBeenLastCalledWith(lease);
    rerender(
      <DatabaseView
        {...props}
        canConfigure={false}
        database={{ ...database, tables: [{ ...planning, rows: [] }] }}
      />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<DatabaseView {...props} canConfigure={false} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it.each([
    ["views.labelOpenOrMove", { time: "19:45" }],
    ["schedule.labelStart", { time: "19:45", duration: 4500 }],
    ["schedule.labelEnd", { duration: 6300 }],
  ] as const)(
    "saves just the changed Gantt cells for %s and restores the bar on failure",
    async (key, values) => {
      const pending = Promise.withResolvers<unknown>();
      client.execute.mockReturnValue(pending.promise);
      renderView({ viewId: "gantt" });
      const chart = screen.getByRole("table");
      const row = screen.getByText(moon).closest("tr")!;
      const locked = screen.getByText("Metropolis").closest("tr")!;
      expect(
        within(locked).queryByRole("button", { name: "views.labelOpenOrMove" }),
      ).toBeNull();
      expect(
        within(locked).getByRole("button", { name: "views.labelOpen" }),
      ).toBeTruthy();
      const before = row.textContent;
      const handle = within(row).getByRole("button", { name: key });
      fireEvent.keyDown(handle, { key: "ArrowRight" });
      expect(row.textContent).not.toBe(before);
      expect(handle.getAttribute("aria-disabled")).toBe("true");
      fireEvent.keyDown(handle, { key: "ArrowLeft" });
      expect(client.execute).toHaveBeenCalledExactlyOnceWith({
        ...target,
        viewId: "gantt",
        rowId: planning.rows[0]!.id,
        expectedValues: { day: "2026-03-30", time: "19:30", duration: 5400 },
        values,
      });
      await act(async () => pending.reject(new Error("DATABASE_CHANGED")));
      expect(screen.getByRole("table")).toBe(chart);
      expect(row.textContent).toBe(before);
      expect(handle.getAttribute("aria-disabled")).toBe("false");
    },
  );
  it("keeps the dates of a moved all-day bar during realtime confirmation", async () => {
    const pending = Promise.withResolvers<unknown>();
    client.execute.mockReturnValue(pending.promise);
    const item = planning.rows[0]!;
    const table = {
      ...planning,
      rows: [
        { ...item, values: { ...item.values, time: null, duration: 86400 } },
      ],
    };
    const initial = {
      ...props,
      viewId: "gantt",
      database: { ...planningDatabase, tables: [table] },
    };
    const view = render(
      <DatabaseView {...initial} revision={initialRevision} />,
      { wrapper: SidebarProvider },
    );
    const room = latestRoom();
    room.receive(initialRevision);
    const chart = screen.getByRole("table");
    fireEvent.keyDown(
      within(chart).getByRole("button", { name: "views.labelOpenOrMove" }),
      { key: "ArrowLeft" },
    );
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      ...target,
      viewId: "gantt",
      rowId: item.id,
      expectedValues: { day: "2026-03-30", time: null, duration: 86400 },
      values: { day: "2026-03-29" },
    });
    room.receive(changedRevision);
    await act(async () => pending.resolve({ data: { id: item.id } }));
    expect(within(chart).getByText("Mar 29, 2026")).toBeTruthy();
    const database = {
      ...planningDatabase,
      tables: [
        {
          ...table,
          rows: table.rows.map((row) => ({
            ...row,
            values: { ...row.values, day: "2026-03-29" },
          })),
        },
      ],
    };
    view.rerender(
      <DatabaseView
        {...initial}
        database={database}
        revision={changedRevision}
      />,
    );
    expect(screen.getByRole("table")).toBe(chart);
    expect(screen.queryByLabelText("views.labelSaving")).toBeNull();
    expect(within(chart).getByText("Mar 29, 2026")).toBeTruthy();
  });
  const linkedBoard: DatabaseTable = {
    ...planning,
    columns: [
      ...planning.columns,
      {
        id: "showing",
        type: "link",
        name: "Vorstellung",
        targetTableId: showings.id,
      },
    ],
    views: [
      { kind: "kanban", id: "board", name: "Kinos", groupColumnId: "showing" },
    ],
    rows: planning.rows.map((row, index) => ({
      ...row,
      values: {
        ...row.values,
        showing: ["evening", "midnight", "midnight", null][index] ?? null,
      },
    })),
  };
  const linkedProps = (linked: DatabaseTable = showings) => ({
    ...props,
    database: { ...planningDatabase, tables: [linkedBoard, linked] },
  });
  const columnLabels = () =>
    screen
      .getAllByRole("region")
      .map((column) => column.getAttribute("aria-label"));
  function dragColumn(
    value: string | null,
    index: number,
    end?: "cancel" | "outside",
  ) {
    const source = { id: "column:" + (value ?? ""), type: "column", index };
    const operation = {
      source,
      target: { id: "other", type: "column", index },
    };
    const preventDefault = vi.fn();
    act(() => {
      client.onDragOver({ operation, preventDefault });
    });
    expect(preventDefault).toHaveBeenCalledOnce();
    act(() => {
      client.onDragEnd({
        operation: end === "outside" ? { source } : operation,
        canceled: end === "cancel",
      });
    });
  }
  it("saves only the active view's column order and keeps the board mounted through confirmation", async () => {
    const pending = Promise.withResolvers<unknown>();
    client.execute.mockReturnValue(pending.promise);
    const view = render(
      <DatabaseView {...props} revision={initialRevision} />,
      { wrapper: SidebarProvider },
    );
    const room = latestRoom();
    room.receive(initialRevision);
    const first = lane("Vorschlag");
    const order = [null, "Vorschlag", "Geplant", "Gezeigt"];
    dragColumn("Geplant", 1);
    dragColumn(null, 0, "cancel");
    dragColumn("Vorschlag", 3, "outside");
    expect(columnLabels()[0]).toBe("Vorschlag");
    expect(client.execute).not.toHaveBeenCalled();
    dragColumn(null, 0);
    expect(columnLabels()).toEqual([
      "views.labelUnassigned",
      "Vorschlag",
      "Geplant",
      "Gezeigt",
    ]);
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      ...target,
      viewId: "board",
      groupColumnId: "status",
      expectedOrder: ["Vorschlag", "Geplant", "Gezeigt", null],
      order,
    });
    dragColumn("Geplant", 0);
    expect(client.execute).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve({ data: { id: "board" } }));
    room.receive(changedRevision);
    expect(lane("Vorschlag")).toBe(first);
    expect(within(first).getByText(moon)).toBeTruthy();
    expect(screen.queryByText("descriptionConnecting")).toBeNull();
    const database = {
      ...planningDatabase,
      tables: [{ ...planning, kanbanColumnOrder: order }],
    };
    view.rerender(
      <DatabaseView
        {...props}
        database={database}
        revision={changedRevision}
      />,
    );
    expect(lane("Vorschlag")).toBe(first);
    expect(columnLabels()[0]).toBe("views.labelUnassigned");
    expect(screen.queryByLabelText("views.labelSaving")).toBeNull();
  });
  it("orders linked columns by ID, ignores missing rows and rolls back a failed save", async () => {
    const pending = Promise.withResolvers<unknown>();
    client.execute.mockReturnValue(pending.promise);
    const board = {
      ...linkedBoard,
      kanbanColumnOrder: ["midnight", "missing", "evening", null],
    };
    const database = { ...planningDatabase, tables: [board, showings] };
    const view = renderView({ database });
    const labels = [
      "Stadtkino · midnight",
      "Stadtkino · evening",
      "Filmmuseum",
      "views.labelUnassigned",
    ];
    expect(columnLabels()).toEqual(labels);
    dragColumn("evening", 0);
    expect(columnLabels()[0]).toBe(labels[1]);
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      ...target,
      viewId: "board",
      groupColumnId: "showing",
      expectedOrder: ["midnight", "evening", "dayOnly", null],
      order: ["evening", "midnight", "dayOnly", null],
    });
    await act(async () => pending.reject(new Error("DATABASE_CHANGED")));
    expect(columnLabels()).toEqual(labels);
    client.actionErrored = true;
    view.rerender(<DatabaseView {...props} database={database} />);
    expect(screen.getByText("views.errorReorder")).toBeTruthy();
  });
  it("shows editors the saved layout without giving them a column handle", () => {
    const board = {
      ...planning,
      kanbanColumnOrder: ["Geplant", null, "Gezeigt", "Vorschlag"],
    };
    renderView({
      database: { ...planningDatabase, tables: [board] },
      canConfigure: false,
    });
    expect(columnLabels()).toEqual([
      "Geplant",
      "views.labelUnassigned",
      "Gezeigt",
      "Vorschlag",
    ]);
    expect(screen.queryByLabelText("labelMoveColumn")).toBeNull();
    dragColumn("Geplant", 2);
    expect(client.execute).not.toHaveBeenCalled();
    expect(
      within(lane("Vorschlag")).getByLabelText("views.labelMove"),
    ).toBeTruthy();
  });
  it("saves a record link as the grouping column and handles a source without grouping columns", async () => {
    const user = userEvent.setup();
    renderView({ database: journal, viewId: "" });
    await user.click(screen.getByLabelText("views.labelAdd"));
    await user.click(
      await screen.findByRole("menuitem", { name: "views.labelNew" }),
    );
    const dialog = within(await screen.findByRole("dialog"));
    await user.type(dialog.getByLabelText("labelName"), "Filmkritiken");
    await choose(user, "labelKind", "views.kanban");
    await choose(user, "labelSource", "Check-in");
    expect(dialog.getByText("views.descriptionGroup")).toBeTruthy();
    await choose(user, "labelSource", "Kritik");
    await choose(user, "labelGroup", "Film");
    await user.click(dialog.getByRole("button", { name: "labelCreate" }));
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      databaseId: journal.id,
      tableId: reviews.id,
      view: { kind: "kanban", name: "Filmkritiken", groupColumnId: "film" },
    });
  });
  it("builds lanes from the visible target rows, including empty lanes, and follows renames and visibility changes", () => {
    const view = renderView(linkedProps());
    expect(within(lane("Stadtkino · evening")).getByText(moon)).toBeTruthy();
    expect(
      within(lane("Stadtkino · midnight")).getByText("Metropolis"),
    ).toBeTruthy();
    expect(within(lane("Filmmuseum")).getByText("0")).toBeTruthy();
    expect(
      within(lane("views.labelUnassigned")).getByText("Sonnenaufgang"),
    ).toBeTruthy();
    const updated = {
      ...showings,
      rows: [
        { id: "evening", values: { venue: "Gartenbaukino" } },
        { id: "new", values: { venue: "Freiluftkino" } },
      ],
    };
    view.rerender(<DatabaseView {...linkedProps(updated)} />);
    expect(screen.queryByText("Filmmuseum")).toBeNull();
    expect(within(lane("Gartenbaukino")).getByText(moon)).toBeTruthy();
    expect(within(lane("Freiluftkino")).getByText("0")).toBeTruthy();
    expect(
      within(lane("views.labelUnassigned")).getByText("Metropolis"),
    ).toBeTruthy();
    expect(screen.queryByText(/midnight/)).toBeNull();
    view.rerender(<DatabaseView {...linkedProps({ ...showings, rows: [] })} />);
    expect(
      within(lane("views.labelUnassigned")).getAllByRole("group"),
    ).toHaveLength(4);
    expect(screen.queryAllByRole("region")).toHaveLength(1);
  });
  it("assigns an empty linked lane using the target ID and clears a link via the menu", async () => {
    const user = userEvent.setup();
    client.execute.mockResolvedValue({ data: { id: "moved" } });
    renderView(linkedProps());
    for (const [name, value] of [
      ["Filmmuseum", "dayOnly"],
      ["views.labelUnassigned", null],
    ] as const) {
      const card = screen
        .getByText(moon)
        .closest("[role=group]") as HTMLElement;
      await user.click(within(card).getByLabelText("views.labelMove"));
      await user.click(await screen.findByRole("menuitem", { name }));
      expect(client.execute).toHaveBeenLastCalledWith({
        ...target,
        viewId: "board",
        rowId: planning.rows[0]!.id,
        expectedValues: { showing: "evening" },
        values: { showing: value },
        beforeRowId: null,
      });
    }
  });
  it("drops before a card under a different record with the same label, then rolls back a rejected move", async () => {
    const pending = Promise.withResolvers<unknown>();
    client.execute.mockReturnValue(pending.promise);
    renderView(linkedProps());
    const operation = {
      source: { id: planning.rows[0]!.id, group: "lane:evening", index: 0 },
      target: {
        id: planning.rows[2]!.id,
        group: "lane:midnight",
        index: 1,
        shape: { center: { y: 50 } },
      },
      position: { current: { y: 25 } },
    };
    const other = lane("Stadtkino · midnight");
    act(() => {
      client.onDragOver({ operation, preventDefault: vi.fn() });
    });
    expect(within(other).getAllByRole("group")[1]?.textContent).toContain(moon);
    await act(async () => {
      client.onDragEnd({ operation });
    });
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      ...target,
      viewId: "board",
      rowId: planning.rows[0]!.id,
      expectedValues: { showing: "evening" },
      values: { showing: "midnight" },
      beforeRowId: planning.rows[2]!.id,
    });
    expect(within(other).getAllByRole("group")[1]?.textContent).toContain(moon);
    await act(async () => pending.reject(new Error("DATABASE_CHANGED")));
    expect(within(lane("Stadtkino · evening")).getByText(moon)).toBeTruthy();
    expect(lane("Stadtkino · midnight")).toBe(other);
  });
  const over = (
    index: number,
    destination: string,
    position?: number,
    below = false,
  ) => {
    const source = {
      id: planning.rows[index]!.id,
      group: "lane:" + (planning.rows[index]!.values.status ?? ""),
      index: 0,
    };
    const group = "lane:" + destination;
    const target =
      position === undefined
        ? { id: group }
        : { id: "other", group, index: position, shape: { center: { y: 50 } } };
    const operation = {
      source,
      target,
      position: { current: { y: below ? 75 : 25 } },
    };
    const preventDefault = vi.fn();
    act(() => {
      client.onDragOver({ operation, preventDefault });
    });
    expect(preventDefault).toHaveBeenCalledOnce();
    return operation;
  };
  async function drag(
    index: number,
    destination: string,
    position?: number,
    below = false,
  ) {
    const operation = over(index, destination, position, below);
    await act(async () => {
      client.onDragEnd({ operation });
    });
  }
  it("previews the selected gap, including an empty lane, and restores the original position on cancel", async () => {
    renderView();
    const cardTitles = (name: string) =>
      within(lane(name))
        .getAllByRole("group")
        .map((card) => card.querySelector("[title]")?.textContent);
    over(0, "Geplant", 0);
    expect(cardTitles("Geplant")).toEqual([moon, "Metropolis"]);
    over(0, "Geplant", 0, true);
    expect(cardTitles("Geplant")).toEqual(["Metropolis", moon]);
    over(0, "");
    expect(cardTitles("views.labelUnassigned")).toEqual([
      "Sonnenaufgang",
      moon,
    ]);
    act(() => {
      client.onDragOver({ preventDefault: vi.fn(), operation: {} });
    });
    expect(cardTitles("Vorschlag")).toEqual([moon]);
    const operation = over(0, "Gezeigt");
    await act(async () => {
      client.onDragEnd({ operation, canceled: true });
    });
    expect(cardTitles("Vorschlag")).toEqual([moon]);
    expect(client.execute).not.toHaveBeenCalled();
  });
  const orderedBoard = {
    ...planning,
    kanbanOrder: [
      planning.rows[2]!.id,
      "hidden",
      planning.rows[0]!.id,
      planning.rows[1]!.id,
    ],
    rows: planning.rows.map((row) => ({
      ...row,
      values: { ...row.values, status: "Vorschlag" },
    })),
  };
  const orderedTitles = () =>
    within(lane("Vorschlag"))
      .getAllByRole("group")
      .map((card) => card.querySelector("[title]")?.textContent);
  it("keeps a board-specific order and reorders within a lane relative to the next visible card", async () => {
    client.execute.mockReturnValue(new Promise(() => {}));
    renderView({ database: { ...planningDatabase, tables: [orderedBoard] } });
    expect(orderedTitles()).toEqual([
      "Der General",
      moon,
      "Metropolis",
      "Sonnenaufgang",
    ]);
    await drag(0, "Vorschlag", 2);
    expect(orderedTitles()).toEqual([
      "Der General",
      "Metropolis",
      moon,
      "Sonnenaufgang",
    ]);
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      ...target,
      viewId: "board",
      rowId: planning.rows[0]!.id,
      beforeRowId: planning.rows[3]!.id,
      expectedValues: { status: "Vorschlag" },
      values: { status: "Vorschlag" },
    });
    expect(planning.rows[0]!.values.title).toBe(moon);
  });
  it.each([
    ["Up", 2],
    ["Down", 3],
  ] as const)(
    "moves one step %s using the card menu",
    async (direction, anchor) => {
      const user = userEvent.setup();
      client.execute.mockReturnValue(new Promise(() => {}));
      renderView({ database: { ...planningDatabase, tables: [orderedBoard] } });
      await user.click(
        within(
          screen.getByText(moon).closest("[role=group]") as HTMLElement,
        ).getByLabelText("views.labelMove"),
      );
      await user.click(
        await screen.findByRole("menuitem", {
          name: "views.labelMove" + direction,
        }),
      );
      expect(client.execute).toHaveBeenCalledWith(
        expect.objectContaining({ beforeRowId: planning.rows[anchor]!.id }),
      );
    },
  );
  it("saves the chosen position before a card in another lane", async () => {
    client.execute.mockReturnValue(new Promise(() => {}));
    renderView();
    await drag(0, "Geplant", 0);
    expect(client.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        beforeRowId: planning.rows[1]!.id,
        values: { status: "Geplant" },
      }),
    );
    expect(within(lane("Geplant")).getByText(moon)).toBeTruthy();
  });
  async function startMove() {
    const pending = Promise.withResolvers<unknown>();
    client.execute.mockReturnValue(pending.promise);
    const view = render(
      <DatabaseView {...props} revision={initialRevision} />,
      { wrapper: SidebarProvider },
    );
    const room = latestRoom();
    room.receive(initialRevision);
    const board = lane("Geplant");
    await drag(0, "Geplant");
    return { view, room, board, pending };
  }
  it.each(["socket", "server"])(
    "keeps the board mounted when the %s sends the updated revision first",
    async (first) => {
      const { view, room, board, pending } = await startMove();
      const database = {
        ...planningDatabase,
        tables: [
          {
            ...planning,
            rows: planning.rows.map((row, i) =>
              i === 0
                ? {
                    ...row,
                    values: {
                      ...row.values,
                      status: "Geplant",
                      title: "Confirmed",
                    },
                  }
                : row,
            ),
          },
        ],
      };
      const socket = () => room.receive(changedRevision);
      const server = () =>
        view.rerender(
          <DatabaseView
            {...props}
            database={database}
            revision={changedRevision}
          />,
        );
      expect(within(board).getByText(moon)).toBeTruthy();
      if (first === "socket") socket();
      else server();
      await act(async () => pending.resolve({ data: { id: "ok" } }));
      expect(lane("Geplant")).toBe(board);
      expect(within(board).getByText(moon)).toBeTruthy();
      expect(screen.queryByText("Confirmed")).toBeNull();
      expect(screen.queryByText("descriptionConnecting")).toBeNull();
      await drag(0, "Gezeigt");
      expect(client.execute).toHaveBeenCalledTimes(1);
      if (first === "socket") server();
      else socket();
      expect(lane("Geplant")).toBe(board);
      expect(within(board).getByText("Confirmed")).toBeTruthy();
      expect(screen.queryByLabelText("views.labelSaving")).toBeNull();
      expect(client.refresh).not.toHaveBeenCalled();
      room.receive(initialRevision);
      expect(lane("Geplant")).toBe(board);
      expect(client.refresh).toHaveBeenCalledTimes(1);
    },
  );
  it("rolls a failed drop back in place", async () => {
    const { pending, board } = await startMove();
    await act(async () => pending.reject(new Error("DATABASE_CHANGED")));
    expect(lane("Geplant")).toBe(board);
    expect(within(lane("Vorschlag")).getByText(moon)).toBeTruthy();
    expect(screen.queryByLabelText("views.labelSaving")).toBeNull();
  });
  it.each([newAccess, "unavailable", "denied"])(
    "hides the preview on access change or interruption (%s)",
    async (revision) => {
      const { room } = await startMove();
      room.receive(revision);
      expect(screen.queryByRole("region", { name: "Geplant" })).toBeNull();
      room.receive(changedRevision);
      expect(screen.queryByRole("region", { name: "Geplant" })).toBeNull();
    },
  );
  it("bounds the preview if the matching revision never arrives", async () => {
    vi.useFakeTimers();
    const { room } = await startMove();
    room.receive(changedRevision);
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(screen.queryByRole("region", { name: "Geplant" })).toBeNull();
  });
  it("moves only writable rows between Kanban lanes, including unassigned, by drag or menu", async () => {
    client.execute.mockResolvedValue({ data: { id: "changed" } });
    const user = userEvent.setup();
    const table = {
      ...planning,
      rows: planning.rows.map((row, index) => ({
        ...row,
        canWrite: index !== 2,
      })),
    };
    renderView({
      database: { ...planningDatabase, tables: [table] },
      canConfigure: false,
    });
    expect(screen.queryByLabelText("views.labelAdd")).toBeNull();
    expect(screen.queryByText("views.labelEdit")).toBeNull();
    expect(screen.getAllByLabelText("views.labelMove")).toHaveLength(2);
    await drag(1, "Gezeigt");
    await drag(2, "Geplant");
    await drag(0, "Vorschlag");
    expect(client.execute).not.toHaveBeenCalled();
    await drag(0, "");
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      ...target,
      beforeRowId: null,
      viewId: "board",
      rowId: planning.rows[0]!.id,
      expectedValues: { status: "Vorschlag" },
      values: { status: null },
    });
    await user.click(
      within(
        screen.getByRole("region", { name: "views.labelUnassigned" }),
      ).getByLabelText("views.labelMove"),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Geplant" }));
    expect(client.execute).toHaveBeenLastCalledWith({
      ...target,
      beforeRowId: null,
      viewId: "board",
      rowId: planning.rows[3]!.id,
      expectedValues: { status: null },
      values: { status: "Geplant" },
    });
  });
  it("sends a date-only calendar patch with both expected values and keeps read-only views noninteractive", async () => {
    client.execute.mockResolvedValue({ data: { id: "changed" } });
    const view = renderView({ viewId: "dates" });
    const drop = () =>
      client.onDragEnd({
        operation: {
          source: { id: planning.rows[0]!.id },
          target: { data: { day: "2026-04-04" } },
        },
      });
    drop();
    expect(client.execute).toHaveBeenCalledExactlyOnceWith({
      ...target,
      viewId: "dates",
      rowId: planning.rows[0]!.id,
      expectedValues: { day: "2026-03-30", time: "19:30" },
      values: { day: "2026-04-04" },
    });
    view.rerender(
      <DatabaseView
        {...props}
        viewId="dates"
        canWrite={false}
        canConfigure={false}
      />,
    );
    drop();
    expect(client.execute).toHaveBeenCalledTimes(1);
    view.rerender(<DatabaseView {...props} viewId="timeline" />);
    expect(screen.getByText("Die Reise zum Mond")).toBeTruthy();
    view.rerender(<DatabaseView {...props} viewId="gantt" />);
    expect(
      screen.getByRole("table", { name: "schedule.labelGantt" }),
    ).toBeTruthy();
  });
});
