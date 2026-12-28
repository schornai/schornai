import { describe, expect, it, vi } from "vitest";
import { database } from "./helpers/supabase";
import type {
  DatabaseColumn,
  DatabaseOptions,
  DatabaseRow,
} from "../packages/database/src/database/_types";
import { saveDatabaseView } from "../packages/database/src/database/saveDatabaseView";
import { deleteDatabaseView } from "../packages/database/src/database/deleteDatabaseView";
import { moveDatabaseRow } from "../packages/database/src/database/moveDatabaseRow";
import { setDatabaseKanbanColumns } from "../packages/database/src/database/setDatabaseKanbanColumns";
import { getDatabase } from "../packages/database/src/database/getDatabase";
import {
  type SavedDatabaseView,
  saveDatabaseViewSchema,
} from "../packages/database/src/database/views";

const id = () => crypto.randomUUID();
const target = { databaseId: id(), tableId: id() };
const customers = id();
const rowId = id();
const day = id(),
  time = id(),
  end = id(),
  duration = id(),
  status = id(),
  title = id(),
  progress = id(),
  predecessor = id(),
  foreignLink = id(),
  multi = id();
const columns: DatabaseColumn[] = [
  { id: day, name: "Start", type: "date", timeColumnId: time },
  { id: time, name: "Time", type: "time" },
  { id: end, name: "End", type: "date" },
  { id: duration, name: "Length", type: "duration" },
  { id: status, name: "Status", type: "select", options: ["Todo", "Done"] },
  { id: multi, name: "Tags", type: "select", options: ["A"], multiple: true },
  { id: title, name: "Title", type: "text" },
  { id: progress, name: "Progress", type: "percent" },
  {
    id: predecessor,
    name: "Predecessor",
    type: "link",
    targetTableId: target.tableId,
  },
  { id: foreignLink, name: "Customer", type: "link", targetTableId: customers },
];
const calendar = {
  id: id(),
  name: "Calendar",
  kind: "calendar",
  dateColumnId: day,
} as const;
const board = {
  id: id(),
  name: "Board",
  kind: "kanban",
  groupColumnId: status,
} as const;
const linkedBoard = { ...board, groupColumnId: foreignLink };
const gantt = {
  id: id(),
  name: "Plan",
  kind: "gantt",
  startColumnId: day,
  endColumnId: end,
  progressColumnId: progress,
} as const;
const values = { [day]: "2026-02-02", [time]: "19:30", [title]: "Film" };
function setup(views: SavedDatabaseView[] = [calendar, board, gantt]) {
  const row: DatabaseRow & { can_write: boolean } = {
    id: rowId,
    values: { ...values },
    can_write: true,
  };
  const { supabase, builders } = database({
    visible_workspace_databases: {
      data: { organization_id: "work", revision: id() },
    },
    visible_database_tables: { data: { columns, views } },
    visible_database_rows: { data: [row] },
  });
  const rpc = vi.fn().mockResolvedValue({ error: null });
  const notifyDatabaseChange = vi.fn();
  const options = {
    supabase,
    supabaseServiceRole: { rpc },
    claims: "admin",
    userId: id(),
    notifyDatabaseChange,
  } as unknown as DatabaseOptions;
  return { row, options, builders, rpc, notifyDatabaseChange };
}

describe("shared view configuration", () => {
  it.each([
    { kind: "calendar", dateColumnId: day },
    { kind: "kanban", groupColumnId: status },
    { kind: "kanban", groupColumnId: foreignLink },
    { kind: "kanban", groupColumnId: predecessor },
    { kind: "timeline", startColumnId: day, endColumnId: duration },
    { kind: "timeline", startColumnId: day, endColumnId: end },
    {
      kind: "gantt",
      startColumnId: day,
      endColumnId: duration,
      progressColumnId: progress,
    },
    {
      kind: "gantt",
      startColumnId: day,
      endColumnId: end,
      predecessorColumnId: predecessor,
    },
  ] as const)(
    "saves valid $kind bindings without replacing other tabs",
    async (fields) => {
      const { options, rpc, notifyDatabaseChange } = setup([board]);
      const view = { ...fields, titleColumnId: title, name: "My view" };
      const result = await saveDatabaseView({ ...target, view }, options);
      expect(rpc).toHaveBeenCalledWith("set_database_views", {
        p_database_id: target.databaseId,
        p_table_id: target.tableId,
        p_columns: columns,
        p_expected_views: [board],
        p_views: [board, { ...view, id: result.id }],
      });
      expect(notifyDatabaseChange).toHaveBeenCalledWith(target.databaseId);
    },
  );
  it.each([
    { ...calendar, dateColumnId: time },
    { ...calendar, dateColumnId: id() },
    { ...calendar, titleColumnId: id() },
    { ...board, groupColumnId: multi },
    { ...board, groupColumnId: title },
    { ...gantt, startColumnId: time },
    { ...gantt, endColumnId: day },
    { ...gantt, endColumnId: time },
    { ...gantt, progressColumnId: duration },
    { ...gantt, predecessorColumnId: id() },
    { ...gantt, predecessorColumnId: title },
    { ...gantt, predecessorColumnId: foreignLink },
  ])("refuses incompatible $kind bindings", async (view) => {
    const { options, rpc } = setup([]);
    await expect(
      saveDatabaseView({ ...target, view }, options),
    ).rejects.toThrow("DATABASE_INVALID_VIEW");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("rejects a link without a target table as a board grouping", async () => {
    const { options, rpc, builders } = setup([]);
    builders.visible_database_tables!.maybeSingle.mockResolvedValueOnce({
      data: {
        columns: [{ id: foreignLink, name: "Customer", type: "link" }],
        views: [],
      },
    });
    await expect(
      saveDatabaseView({ ...target, view: linkedBoard }, options),
    ).rejects.toThrow("DATABASE_INVALID_VIEW");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("removes a predecessor binding only if the editor reviewed the current Gantt view", async () => {
    const linked = { ...gantt, predecessorColumnId: predecessor };
    const { options, rpc } = setup([linked]);
    await expect(
      saveDatabaseView(
        { ...target, view: gantt, expectedView: gantt },
        options,
      ),
    ).rejects.toThrow("DATABASE_CHANGED");
    await saveDatabaseView(
      { ...target, view: gantt, expectedView: linked },
      options,
    );
    expect(rpc).toHaveBeenCalledExactlyOnceWith(
      "set_database_views",
      expect.objectContaining({ p_expected_views: [linked], p_views: [gantt] }),
    );
  });
  it("requires a complete mapping and a unique name per source table", async () => {
    const { options } = setup();
    expect(
      saveDatabaseViewSchema.safeParse({
        ...target,
        view: { kind: "timeline", name: "Missing", startColumnId: day },
      }).success,
    ).toBe(false);
    await expect(
      saveDatabaseView(
        { ...target, view: { ...calendar, name: " Board " } },
        options,
      ),
    ).rejects.toThrow("DATABASE_INVALID_VIEW");
  });
  it("preserves tab identity and position on edit and checks the expected version on delete", async () => {
    const { options, rpc } = setup();
    const view = { ...board, name: "Changed" };
    await expect(
      saveDatabaseView({ ...target, view, expectedView: board }, options),
    ).resolves.toEqual({ id: board.id });
    expect(rpc.mock.calls[0]![1].p_views).toEqual([calendar, view, gantt]);
    await expect(
      deleteDatabaseView({ ...target, expectedView: view }, options),
    ).rejects.toThrow("DATABASE_CHANGED");
    await deleteDatabaseView({ ...target, expectedView: board }, options);
    expect(rpc.mock.calls[1]![1].p_views).toEqual([calendar, gantt]);
  });
  it("does not grant access through a foreign table or disclose errors from the RPC", async () => {
    const { options, builders, rpc, notifyDatabaseChange } = setup();
    builders.visible_database_tables!.maybeSingle.mockResolvedValueOnce({
      data: null,
    });
    const remove = () =>
      deleteDatabaseView({ ...target, expectedView: board }, options);
    await expect(remove()).rejects.toThrow("NOT_AUTHORIZED");
    expect(builders.visible_database_tables!.eq.mock.calls).toEqual([
      ["database_id", target.databaseId],
      ["id", target.tableId],
    ]);
    rpc.mockResolvedValueOnce({ error: { message: "private" } });
    await expect(remove()).rejects.toThrow("DATABASE_SAVE_FAILED");
    options.level = "editor";
    await expect(remove()).rejects.toThrow();
    expect(notifyDatabaseChange).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
describe("Gantt moves and resizes", () => {
  const period = { [day]: "2026-02-02", [time]: "19:30", [duration]: 7200 };
  const plan = {
    ...gantt,
    endColumnId: duration,
    predecessorColumnId: predecessor,
  };
  const input = {
    ...target,
    rowId,
    viewId: plan.id,
    expectedValues: period,
    values: { [duration]: 8100 },
  };
  it.each([
    { [day]: "2026-02-04" },
    { [time]: "19:45", [duration]: 6300 },
    { [duration]: 9000 },
  ])(
    "patches only the schedule fields under the reviewed row lock",
    async (changes) => {
      const { row, options, rpc, notifyDatabaseChange } = setup([plan]);
      options.claims = [{ organization_id: "work", role: "editor" }];
      row.values = {
        ...values,
        ...period,
        [progress]: 40,
        [predecessor]: id(),
      };
      await expect(
        moveDatabaseRow({ ...input, values: changes }, options),
      ).resolves.toEqual({ id: rowId });
      expect(rpc).toHaveBeenCalledExactlyOnceWith(
        "change_reviewed_database_row",
        expect.objectContaining({
          p_row_id: rowId,
          p_operation: "update",
          p_workspace_admin: false,
          p_columns: columns,
          p_expected_values: row.values,
          p_values: changes,
        }),
      );
      expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(
        target.databaseId,
      );
    },
  );
  it("checks both date/time pairs and accepts a missing time only as an explicit null", async () => {
    const endTime = id();
    const timed = [
      ...columns.map((c) =>
        c.id === end ? { ...c, timeColumnId: endTime } : c,
      ),
      { id: endTime, name: "Finish time", type: "time" },
    ];
    const { row, options, rpc, builders } = setup([gantt]);
    builders.visible_database_tables!.maybeSingle.mockResolvedValue({
      data: { columns: timed, views: [gantt] },
    });
    const dates = {
      [day]: "2026-02-04",
      [end]: "2026-02-05",
      [endTime]: "12:00",
    };
    row.values = dates;
    const move = {
      ...input,
      expectedValues: { ...dates, [time]: null },
      values: { [day]: "2026-02-05", [end]: "2026-02-06" },
    };
    for (const expectedValues of [
      dates,
      { ...move.expectedValues, [endTime]: "12:30" },
    ])
      await expect(
        moveDatabaseRow({ ...move, expectedValues }, options),
      ).rejects.toThrow("DATABASE_CHANGED");
    await expect(
      moveDatabaseRow({ ...move, values: { [end]: "2026-02-03" } }, options),
    ).rejects.toThrow("DATABASE_INVALID_CELL");
    await moveDatabaseRow(move, options);
    expect(rpc).toHaveBeenCalledExactlyOnceWith(
      "change_reviewed_database_row",
      expect.objectContaining({
        p_expected_values: dates,
        p_values: move.values,
      }),
    );
  });
  it("rejects stale durations, invalid periods, unrelated cells, read-only rows and unscheduled tasks", async () => {
    const { row, options, rpc, notifyDatabaseChange } = setup([plan]);
    row.values = period;
    for (const invalid of [
      { beforeRowId: null },
      { expectedValues: { ...period, [duration]: 3600 } },
      { expectedValues: { ...period, [progress]: null } },
      { values: { [progress]: 80 } },
      { values: { [predecessor]: id() } },
      { values: { [duration]: -1 } },
      { values: { [duration]: 10.1 } },
      { values: { [duration]: "60" } },
      { values: { [duration]: Number.MAX_SAFE_INTEGER } },
      { values: { [duration]: null } },
      { values: { [day]: null } },
      { values: { [time]: 12 } },
      { values: { [day]: "2026-02-31" } },
    ])
      await expect(
        moveDatabaseRow({ ...input, ...invalid }, options),
      ).rejects.toThrow();
    row.can_write = false;
    await expect(moveDatabaseRow(input, options)).rejects.toThrow(
      "DATABASE_CHANGED",
    );
    row.can_write = true;
    row.values = { ...values };
    await expect(
      moveDatabaseRow(
        { ...input, expectedValues: { ...period, [duration]: null } },
        options,
      ),
    ).rejects.toThrow("DATABASE_INVALID_CELL");
    expect(rpc).not.toHaveBeenCalled();
    expect(notifyDatabaseChange).not.toHaveBeenCalled();
  });
});
describe("shared Kanban column order", () => {
  const expectedOrder = ["Todo", "Done", null];
  const input = {
    ...target,
    viewId: board.id,
    groupColumnId: status,
    expectedOrder,
    order: [null, "Done", "Todo"],
  };
  it("writes the reviewed permutation only for the target board and notifies readers", async () => {
    const { options, rpc, notifyDatabaseChange } = setup();
    options.claims = [{ organization_id: "work", role: "workspace-admin" }];
    await expect(setDatabaseKanbanColumns(input, options)).resolves.toEqual({
      id: board.id,
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("set_database_kanban_columns", {
      p_database_id: target.databaseId,
      p_table_id: target.tableId,
      p_view_id: board.id,
      p_group_column_id: status,
      p_expected_order: input.expectedOrder,
      p_order: input.order,
    });
    expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(
      target.databaseId,
    );
  });
  it.each([
    { order: ["Todo", "Done"] },
    { order: ["Todo", null] },
    { order: ["Todo", "Todo", null] },
    { order: ["Todo", null, null] },
    { order: ["Todo", "Other", null] },
    { expectedOrder: ["Todo", "Todo", null] },
    { expectedOrder: ["Todo", "Done"], order: ["Done", "Todo"] },
  ])("rejects a partial or invalid order before writing", async (changes) => {
    const { options, rpc } = setup();
    await expect(
      setDatabaseKanbanColumns({ ...input, ...changes }, options),
    ).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("checks admin rights and propagates stale order conflicts without notifying readers", async () => {
    const { options, rpc, notifyDatabaseChange } = setup();
    options.level = "editor";
    await expect(setDatabaseKanbanColumns(input, options)).rejects.toThrow(
      "NOT_AUTHORIZED",
    );
    expect(rpc).not.toHaveBeenCalled();
    options.level = "workspace";
    rpc.mockResolvedValueOnce({ error: { message: "DATABASE_CHANGED" } });
    await expect(setDatabaseKanbanColumns(input, options)).rejects.toThrow(
      "DATABASE_CHANGED",
    );
    rpc.mockResolvedValueOnce({ error: { message: "private" } });
    await expect(setDatabaseKanbanColumns(input, options)).rejects.toThrow(
      "DATABASE_SAVE_FAILED",
    );
    expect(notifyDatabaseChange).not.toHaveBeenCalled();
  });
});
describe("moving records", () => {
  it("loads every visible linked lane in table order, even without cards, and projects only labels", async () => {
    const label = id(),
      secret = id();
    const { supabase, builders } = database({
      workspace_databases: {
        data: [
          {
            id: target.databaseId,
            organization_id: "work",
            name: "Production",
            description: "",
          },
        ],
      },
      visible_database_tables: {
        data: [
          { id: target.tableId, name: "Films", columns, views: [linkedBoard] },
          {
            id: customers,
            name: "Customers",
            columns: [
              { id: label, name: "Name", type: "text" },
              { id: secret, name: "Notes", type: "text" },
            ],
          },
        ],
      },
      visible_database_rows: { data: [] },
    });
    const lanes = Array.from({ length: 501 }, () => ({
      id: id(),
      values: { [label]: "Acme", [secret]: "private notes" },
    }));
    const queries = builders.visible_database_rows!;
    queries.throwOnError
      .mockResolvedValueOnce({
        data: [{ id: rowId, values: { [foreignLink]: lanes[0]!.id } }],
      })
      .mockResolvedValueOnce({ data: lanes.slice(0, 500) })
      .mockResolvedValueOnce({ data: lanes.slice(500) });
    const columnOrder = [null, ...lanes.map((lane) => lane.id).reverse()];
    supabase.rpc
      .mockResolvedValueOnce({ data: [rowId] })
      .mockResolvedValueOnce({ data: columnOrder });
    const loaded = await getDatabase(
      target.databaseId,
      { supabase } as unknown as DatabaseOptions,
      {
        view: { tableId: target.tableId, viewId: linkedBoard.id },
      },
    );
    expect(queries.eq.mock.calls).toEqual([
      ["table_id", target.tableId],
      ["table_id", customers],
      ["table_id", customers],
    ]);
    expect(queries.range).toHaveBeenLastCalledWith(500, 999);
    expect(loaded.tables[0]!.kanbanColumnOrder).toEqual(columnOrder);
    expect(loaded.tables[1]).not.toHaveProperty("kanbanColumnOrder");
    expect(loaded.tables[1]!.rows).toEqual(
      lanes.map(({ id }) => ({ id, values: { [label]: "Acme" } })),
    );
  });
  it("loads visible board order only for the selected board and leaves source rows intact", async () => {
    const second = id();
    const { supabase } = database({
      workspace_databases: {
        data: [
          {
            id: target.databaseId,
            organization_id: "films",
            name: "Films",
            description: "",
          },
        ],
      },
      visible_database_tables: {
        data: [
          {
            id: target.tableId,
            name: "Films",
            columns,
            views: [board, calendar],
          },
        ],
      },
      visible_database_rows: {
        data: [
          { id: rowId, values },
          { id: second, values: {} },
        ],
      },
    });
    const options = { supabase } as unknown as DatabaseOptions;
    const view = { tableId: target.tableId, viewId: board.id };
    await getDatabase(target.databaseId, options, {
      view: { ...view, viewId: calendar.id },
    });
    await getDatabase(target.databaseId, options, { view, schemaOnly: true });
    expect(supabase.rpc).not.toHaveBeenCalled();
    const columnOrder = ["Done", null, "Todo"];
    supabase.rpc
      .mockResolvedValueOnce({ data: [second, rowId] })
      .mockResolvedValueOnce({ data: columnOrder });
    const loaded = await getDatabase(target.databaseId, options, { view });
    const args = {
      p_database_id: target.databaseId,
      p_table_id: target.tableId,
      p_view_id: board.id,
    };
    expect(supabase.rpc).toHaveBeenCalledTimes(2);
    expect(supabase.rpc).toHaveBeenCalledWith("database_kanban_order", args);
    expect(supabase.rpc).toHaveBeenCalledWith("database_kanban_columns", args);
    expect(loaded.tables[0]!.kanbanColumnOrder).toEqual(columnOrder);
    expect(loaded.tables[0]!.kanbanOrder).toEqual([second, rowId]);
    expect(loaded.tables[0]!.rows.map((r) => r.id)).toEqual([rowId, second]);
    supabase.rpc
      .mockResolvedValueOnce({ error: { message: "private" } })
      .mockResolvedValueOnce({ data: columnOrder });
    await expect(
      getDatabase(target.databaseId, options, { view }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    supabase.rpc
      .mockResolvedValueOnce({ data: [second, rowId] })
      .mockResolvedValueOnce({ data: null });
    await expect(
      getDatabase(target.databaseId, options, { view }),
    ).rejects.toThrow("NOT_AUTHORIZED");
  });
  const input = {
    ...target,
    rowId,
    viewId: calendar.id,
    expectedValues: { [day]: values[day]!, [time]: values[time]! },
    values: { [day]: "2026-02-04", [time]: null },
  };
  it("checks a linked lane with the caller's row policies before moving into it, even without an anchor", async () => {
    const { options, builders, rpc, notifyDatabaseChange } = setup([
      linkedBoard,
    ]);
    options.claims = [{ organization_id: "work", role: "editor" }];
    const lane = id();
    const card = {
      ...target,
      rowId,
      viewId: linkedBoard.id,
      beforeRowId: null,
      expectedValues: { [foreignLink]: null },
      values: { [foreignLink]: lane },
    };
    const query = builders.visible_database_rows!;
    await expect(
      moveDatabaseRow({ ...card, values: { [foreignLink]: "Acme" } }, options),
    ).rejects.toThrow("DATABASE_INVALID_CELL");
    query.maybeSingle.mockResolvedValueOnce({ data: null });
    await expect(moveDatabaseRow(card, options)).rejects.toThrow(
      "DATABASE_CHANGED",
    );
    expect(query.select).toHaveBeenLastCalledWith("id");
    expect(query.eq.mock.calls.slice(-3)).toEqual([
      ["database_id", target.databaseId],
      ["table_id", customers],
      ["id", lane],
    ]);
    expect(rpc).not.toHaveBeenCalled();
    expect(notifyDatabaseChange).not.toHaveBeenCalled();
    query.maybeSingle.mockResolvedValueOnce({ data: { id: lane } });
    await moveDatabaseRow(card, options);
    expect(rpc).toHaveBeenCalledExactlyOnceWith(
      "move_database_kanban_card",
      expect.objectContaining({
        p_columns: columns,
        p_values: card.values,
        p_expected_values: values,
        p_workspace_admin: false,
      }),
    );
    expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(
      target.databaseId,
    );
  });
  it("reorders by a visible link, clears a link and keeps a projected unassigned reorder distinct", async () => {
    const { options, builders, rpc } = setup([linkedBoard]);
    const lane = id();
    const card = {
      ...target,
      rowId,
      viewId: linkedBoard.id,
      beforeRowId: id(),
      expectedValues: { [foreignLink]: lane },
      values: { [foreignLink]: lane },
    };
    const query = builders.visible_database_rows!;
    const source = { id: rowId, values: card.values };
    const anchor = { id: card.beforeRowId, values: card.values };
    query.throwOnError
      .mockResolvedValueOnce({ data: [source] })
      .mockResolvedValueOnce({ data: [anchor] });
    await moveDatabaseRow(card, options);
    query.throwOnError.mockResolvedValueOnce({ data: [source] });
    const unassigned = { [foreignLink]: null };
    await moveDatabaseRow(
      { ...card, values: unassigned, beforeRowId: null },
      options,
    );
    await moveDatabaseRow(
      { ...card, values: unassigned, expectedValues: unassigned },
      options,
    );
    expect(query.maybeSingle).not.toHaveBeenCalled();
    expect(
      rpc.mock.calls.map(([, p]) => [
        p.p_values,
        p.p_expected_values,
        p.p_before_row_id,
      ]),
    ).toEqual([
      [card.values, card.values, card.beforeRowId],
      [unassigned, card.values, undefined],
      [unassigned, values, card.beforeRowId],
    ]);
  });
  it("checks the projected row under the SQL lock and only edits the mapped cells", async () => {
    const { options, rpc, notifyDatabaseChange } = setup();
    options.claims = [{ organization_id: "work", role: "editor" }];
    await moveDatabaseRow(input, options);
    expect(rpc).toHaveBeenCalledWith(
      "change_reviewed_database_row",
      expect.objectContaining({
        p_expected_values: values,
        p_values: input.values,
        p_columns: columns,
        p_workspace_admin: false,
        p_user_id: options.userId,
      }),
    );
    await moveDatabaseRow(
      {
        ...input,
        viewId: board.id,
        values: { [status]: "Todo" },
        expectedValues: { [status]: null },
      },
      options,
    );
    expect(rpc.mock.calls[1]![1].p_values).toEqual({ [status]: "Todo" });
    expect(notifyDatabaseChange).toHaveBeenCalledTimes(2);
  });
  it("appends to the destination and checks card, lane and authorization before committing", async () => {
    const { options, rpc, notifyDatabaseChange } = setup();
    const card = {
      ...target,
      rowId,
      viewId: board.id,
      values: { [status]: "Todo" },
      expectedValues: { [status]: null },
      beforeRowId: null,
    };
    for (const invalid of [
      { ...card, beforeRowId: rowId },
      { ...card, values: { [status]: "Unknown" } },
      { ...card, expectedValues: { [status]: "Done" } },
      { ...card, beforeRowId: id() },
      { ...input, beforeRowId: null },
    ])
      await expect(moveDatabaseRow(invalid, options)).rejects.toThrow();
    options.level = "user";
    await expect(moveDatabaseRow(card, options)).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
    options.level = "editor";
    rpc.mockResolvedValueOnce({ error: { message: "untrusted" } });
    await expect(moveDatabaseRow(card, options)).rejects.toThrow(
      "DATABASE_SAVE_FAILED",
    );
    expect(notifyDatabaseChange).not.toHaveBeenCalled();
    await expect(moveDatabaseRow(card, options)).resolves.toEqual({
      id: rowId,
    });
    expect(rpc).toHaveBeenLastCalledWith(
      "move_database_kanban_card",
      expect.objectContaining({
        p_database_id: target.databaseId,
        p_table_id: target.tableId,
        p_view_id: board.id,
        p_row_id: rowId,
        p_before_row_id: undefined,
        p_values: card.values,
        p_expected_values: values,
        p_columns: columns,
        p_workspace_admin: true,
        p_user_id: options.userId,
      }),
    );
    expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(
      target.databaseId,
    );
  });
  it("rejects stale times, invalid values, unknown views, unauthorized columns and read-only rows", async () => {
    const { options, rpc, row } = setup();
    for (const patch of [
      { viewId: id() },
      { viewId: gantt.id },
      { values: {} },
      { values: { [title]: "unexpected" } },
      { expectedValues: { [day]: values[day], [time]: null } },
      { values: { [day]: "2026-02-29" } },
    ]) {
      await expect(
        moveDatabaseRow({ ...input, ...patch }, options),
      ).rejects.toThrow();
    }
    row.can_write = false;
    await expect(moveDatabaseRow(input, options)).rejects.toThrow(
      "DATABASE_CHANGED",
    );
    expect(rpc).not.toHaveBeenCalled();
  });
  it("respects active leases and does not send change events after a conflict", async () => {
    const { options, rpc, notifyDatabaseChange } = setup();
    rpc.mockResolvedValueOnce({ error: { message: "DATABASE_ROW_LOCKED" } });
    await expect(moveDatabaseRow(input, options)).rejects.toThrow(
      "DATABASE_ROW_LOCKED",
    );
    expect(notifyDatabaseChange).not.toHaveBeenCalled();
  });
});
