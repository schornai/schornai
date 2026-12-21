// @vitest-environment jsdom
import { client } from "./client-setup";
import { EventEmitter } from "node:events";
import { Doc } from "yjs";
import type { ReactNode } from "react";
import { beforeEach, afterEach, vi, it, expect } from "vitest";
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
import { getDatabaseUpdates } from "@schornio/aibox-realtime/documents/database/_schema";
import {
  tableDisplay,
  columnLayout,
  linkOptions,
} from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/tableDisplay";
import { DatabaseColumnEditor } from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseColumnEditor";
import { DatabaseCellEditor } from "../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseCellEditor";
import { deleteColumn } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/deleteColumn";
import { deleteRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/deleteRow";
import { addTable } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/addTable";
import { addRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/addRow";
import { lockRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/lockRow";
import { updateRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/updateRow";
import {
  films,
  reviews,
  showings,
  journal,
  editor,
} from "../../apps/web/stories/(main)/app/databases/[databaseId]/fixtures";

vi.mock("@/lib/RealtimeRoom", () => ({
  RealtimeRoom: ({ children }: { children: ReactNode }) => children,
}));
vi.doUnmock("@schornio/aibox-package-ui/components/markdown-prose");
vi.doUnmock("@schornio/aibox-package-ui/components/markdown");
const { DatabaseGrid } =
  await import("../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseGrid");
const { DatabaseView } =
  await import("../../apps/web/app/(main)/app/databases/[databaseId]/_components/DatabaseView");
vi.mock("@hocuspocus/provider-react", () => ({
  useHocuspocusProvider: () => provider,
}));
vi.mock("../../apps/web/app/_models/getDatabaseContext", () => ({
  getDatabaseContext: vi.fn(),
}));
const provider = Object.assign(new EventEmitter(), {
  document: new Doc(),
  isSynced: true,
});
const grid = {
  database: journal,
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
  provider.document = new Doc();
});
afterEach(() => {
  cleanup();
  provider.document.destroy();
  provider.removeAllListeners();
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
  ).toEqual(["Die Reise zum Mond · first", "Die Reise zum Mond · copy"]);
  expect(
    linkOptions({ ...films, columns: [], rows: [films.rows[0]!] }, "en", [
      "No",
      "Yes",
    ]),
  ).toEqual([{ value: "first", label: "first" }]);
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

it("refreshes on revisions and reconnection, and navigates to the new table after success", async () => {
  render(<DatabaseView {...grid} />, { wrapper: SidebarProvider });
  expect(client.refresh).toHaveBeenCalledTimes(1);
  act(() => getDatabaseUpdates(provider.document).set("revision", "updated"));
  expect(client.refresh).toHaveBeenCalledTimes(2);
  act(() => provider.emit("status", { status: "disconnected" }));
  expect(screen.getByText("descriptionConnecting")).toBeTruthy();
  act(() => provider.emit("synced", { state: true }));
  expect(client.refresh).toHaveBeenCalledTimes(3);
  fireEvent.click(screen.getByLabelText("labelNewTable"));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("labelName"), {
    target: { value: "Second" },
  });
  fireEvent.click(dialog.getByText("labelCreate"));
  expect(client.execute).toHaveBeenCalledWith({
    databaseId: journal.id,
    name: "Second",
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
  expect(screen.getByText("labelEmpty")).toBeTruthy();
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
  expect(headers()).toEqual(["#", "Jahr", "Titel", "Bewertung", "Gesehen", ""]);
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
    "",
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
  const target = { databaseId: journal.id, tableId: films.id, rowId: "first" };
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
  expect(client.execute).toHaveBeenCalledWith({ ...target, rowId: "first" });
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
    expect.objectContaining({ values: { test: "second" } }),
  );
});
it("renews the lease during editing and surfaces a lost lease", () => {
  vi.useFakeTimers();
  openCell("rating", 3.5, { halfStars: true });
  act(() => vi.advanceTimersByTime(20000));
  expect(client.execute).toHaveBeenCalledWith({
    databaseId: journal.id,
    tableId: films.id,
    rowId: "first",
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
  expect(screen.getByText("descriptionFirstRow")).toBeTruthy();
  result.rerender(
    <DatabaseGrid
      {...grid}
      canConfigure={false}
      canWrite={false}
      table={table}
    />,
  );
  expect(screen.getByText("descriptionEmptyTable")).toBeTruthy();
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
  fireEvent.click(screen.getByLabelText("labelNewTable"));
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
  const target = { databaseId: journal.id, tableId: films.id, rowId: "first" };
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
