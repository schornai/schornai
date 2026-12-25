import { describe, expect, it, vi } from "vitest";
import { database } from "./helpers/supabase";
import { getDatabaseChanges } from "../packages/database/src/database/getDatabaseChanges";
import { undoDatabaseChange } from "../packages/database/src/database/undoDatabaseChange";
import { updateRow } from "../packages/database/src/database/updateRow";
import { saveColumn } from "../packages/database/src/database/saveColumn";
import type {
  DatabaseColumn,
  DatabaseOptions,
  DatabaseRow,
} from "../packages/database/src/database/_types";

const target = {
  databaseId: crypto.randomUUID(),
  tableId: crypto.randomUUID(),
};
const userId = crypto.randomUUID();
const rowId = crypto.randomUUID();
const revision = crypto.randomUUID();
const agentId = "planner";
const changeId = crypto.randomUUID();
const undoId = crypto.randomUUID();
const title: DatabaseColumn = {
  id: crypto.randomUUID(),
  name: "Title",
  type: "text",
};
const score: DatabaseColumn = {
  id: crypto.randomUUID(),
  name: "Score",
  type: "number",
};
const notes: DatabaseColumn = {
  id: crypto.randomUUID(),
  name: "Notes",
  type: "markdown",
};
const request = { ...target, scope: "rows" as const, changeId };
const undoColumns = { ...request, scope: "columns" as const };
const entry = {
  id: changeId,
  created_at: new Date().toISOString(),
  operation: "update",
  row_id: rowId,
  row_label: "B",
  user_id: userId,
  user_name: "Anja Kern",
  agent_id: agentId,
  agent_name: "Planner",
  cells: [
    {
      columnId: title.id,
      type: title.type,
      targetTableId: null,
      name: title.name,
      before: "A",
      after: "B",
    },
  ],
  columns_before: [],
  columns_after: [],
  undo_of: null,
  undone_by: null,
};
function schemaEntry(before: DatabaseColumn[], after: DatabaseColumn[]) {
  return {
    ...entry,
    operation: "columns",
    row_id: null,
    row_label: null,
    cells: [],
    columns_before: before,
    columns_after: after,
    agent_id: null,
    agent_name: null,
  };
}

function setup(
  entries: unknown[] = [entry],
  columns: DatabaseColumn[] = [title],
  values: DatabaseRow["values"] = {},
) {
  const reader = database({
    visible_workspace_databases: {
      data: { organization_id: "workspace", revision },
    },
    visible_database_tables: { data: { columns, own_rows_only: false } },
    visible_database_rows: { data: [{ id: rowId, values }] },
    database_rows: { data: [] },
  });
  const admin = database({ database_changes: { data: entries } });
  const rpc = vi.fn().mockResolvedValue({ data: { changeId: undoId } });
  const options = {
    supabase: reader.supabase,
    supabaseServiceRole: { ...admin.supabase, rpc },
    level: "workspace",
    userId,
    agentId,
    claims: [{ organization_id: "workspace", role: "workspace-admin" }],
  } as unknown as DatabaseOptions;
  return {
    options,
    rpc,
    history: admin.builders.database_changes,
    tables: reader.builders,
  };
}

describe("database change history", () => {
  it("displays file names and only currently readable link targets without changing the undo patch", async () => {
    const film = crypto.randomUUID();
    const hidden = crypto.randomUUID();
    const attachment: DatabaseColumn = {
      id: crypto.randomUUID(),
      name: "Script",
      type: "attachment",
    };
    const link: DatabaseColumn = {
      id: crypto.randomUUID(),
      name: "Film",
      type: "link",
      targetTableId: crypto.randomUUID(),
    };
    const file = {
      name: "script.pdf",
      type: "application/pdf",
      size: 333,
      path: "private/location",
    };
    const cells = [
      {
        columnId: link.id,
        name: link.name,
        type: link.type,
        targetTableId: link.targetTableId,
        before: hidden,
        after: film,
      },
      {
        columnId: attachment.id,
        name: attachment.name,
        type: attachment.type,
        targetTableId: null,
        before: [file],
        after: null,
      },
    ];
    const { options, tables, rpc } = setup(
      [{ ...entry, cells }],
      [attachment, link],
    );
    options.claims = [{ organization_id: "workspace", role: "editor" }];
    tables.database_rows.in.mockResolvedValue({
      data: [{ id: film, table_id: link.targetTableId }],
    });
    const [change] = await getDatabaseChanges(target, options);
    expect(tables.database_rows.select).toHaveBeenCalledWith("id,table_id");
    expect(tables.database_rows.in).toHaveBeenCalledWith("id", [hidden, film]);
    expect(change?.cells).toEqual([
      { columnId: link.id, name: link.name, before: null, after: film },
      {
        columnId: attachment.id,
        name: attachment.name,
        before: ["script.pdf"],
        after: null,
      },
    ]);
    expect(JSON.stringify(change)).not.toContain(hidden);
    expect(JSON.stringify(change)).not.toContain(file.path);
    await undoDatabaseChange(request, options);
    expect(rpc).toHaveBeenCalledWith(
      "change_database_row",
      expect.objectContaining({ p_undo_of: changeId }),
    );
    expect(tables.database_rows.in).toHaveBeenCalledTimes(1);
  });
  it("redacts stale and mismatched links and fails closed on a target lookup error", async () => {
    const film = crypto.randomUUID();
    const { options, tables } = setup([
      {
        ...entry,
        cells: [
          {
            ...entry.cells[0],
            type: "link",
            targetTableId: crypto.randomUUID(),
            before: film,
            after: crypto.randomUUID(),
          },
        ],
      },
    ]);
    tables.database_rows.in
      .mockResolvedValueOnce({
        data: [{ id: film, table_id: crypto.randomUUID() }],
      })
      .mockResolvedValueOnce({ error: { message: "private" } });
    const [change] = await getDatabaseChanges(target, options);
    expect(change?.cells[0]).toMatchObject({ before: null, after: null });
    await expect(getDatabaseChanges(target, options)).rejects.toThrow(
      "DATABASE_HISTORY_FAILED",
    );
  });
  it("denies history and undo for filtered or disabled editor reads while retaining admin access", async () => {
    const { options, history, rpc, tables } = setup();
    const editor = {
      ...options,
      claims: [{ organization_id: "workspace", role: "editor" as const }],
    };
    for (const editorRead of ["none", "filter"]) {
      tables.visible_database_tables.maybeSingle.mockResolvedValue({
        data: {
          columns: [title],
          own_rows_only: false,
          access_modes: {
            userRead: "all",
            editorRead,
            editorWrite: "all",
            showOwner: false,
          },
        },
      });
      await expect(getDatabaseChanges(target, editor)).rejects.toThrow(
        "NOT_AUTHORIZED",
      );
      await expect(undoDatabaseChange(request, editor)).rejects.toThrow(
        "NOT_AUTHORIZED",
      );
    }
    expect(history.select).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
    expect(await getDatabaseChanges(target, options)).toHaveLength(1);
  });
  it("scopes history by the editor's rule independently of the users' visibility and fences policy changes", async () => {
    const { options, history, tables } = setup();
    options.claims = [{ organization_id: "workspace", role: "editor" }];
    tables.visible_database_tables.maybeSingle.mockResolvedValue({
      data: {
        columns: [title],
        own_rows_only: false,
        access_modes: {
          userRead: "all",
          editorRead: "own",
          editorWrite: "all",
          showOwner: true,
        },
      },
    });
    await getDatabaseChanges({ ...target, scope: "rows" }, options);
    expect(history.eq).toHaveBeenCalledWith(
      "database_tables.row_access->editorRead->>mode",
      "own",
    );
    expect(history.eq).toHaveBeenCalledWith("row_owner_id", userId);
  });
  it.each([true, false])(
    "keeps history visible but prevents editors from undoing protected rows (own rows %s)",
    async (ownRowsOnly) => {
      const { options, tables, history, rpc } = setup();
      tables.visible_database_tables.maybeSingle.mockResolvedValue({
        data: {
          columns: [title],
          own_rows_only: ownRowsOnly,
          editors_read_only: true,
        },
      });
      const editor = {
        ...options,
        claims: [{ organization_id: "workspace", role: "editor" as const }],
      };
      await expect(undoDatabaseChange(request, editor)).rejects.toThrow(
        "NOT_AUTHORIZED",
      );
      expect(history.select).not.toHaveBeenCalled();
      expect(rpc).not.toHaveBeenCalled();
      expect(
        await getDatabaseChanges({ ...target, scope: "rows" }, editor),
      ).toHaveLength(1);
      if (ownRowsOnly)
        expect(history.eq).toHaveBeenCalledWith("row_owner_id", userId);
      else expect(history.eq).not.toHaveBeenCalledWith("row_owner_id", userId);
      await undoDatabaseChange(request, options);
      expect(rpc.mock.lastCall![1]).toMatchObject({ p_workspace_admin: true });
    },
  );
  it("limits history to authorized editors and the requested table before using service access", async () => {
    const { options, tables } = setup();
    await expect(
      getDatabaseChanges(target, { ...options, level: "user" }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    await expect(
      undoDatabaseChange(undoColumns, { ...options, level: "editor" }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    tables.visible_database_tables.maybeSingle.mockResolvedValue({
      data: null,
    });
    await expect(getDatabaseChanges(target, options)).rejects.toThrow(
      "NOT_AUTHORIZED",
    );
    expect(tables.visible_database_tables.eq).toHaveBeenCalledWith(
      "database_id",
      target.databaseId,
    );
    expect(tables.visible_database_tables.eq).toHaveBeenCalledWith(
      "id",
      target.tableId,
    );
    expect(options.supabaseServiceRole.from).not.toHaveBeenCalled();
  });

  it("pages only changes, preserving names and the original column details", async () => {
    const renamed = { ...score, name: "Stars" };
    const { options, history, tables } = setup([
      { ...entry, undone_by: undoId },
      {
        ...schemaEntry([title, score], [title, renamed, notes]),
        undo_of: changeId,
      },
    ]);
    const result = await getDatabaseChanges(
      { ...target, offset: 50, limit: 10 },
      options,
    );
    expect(result[0]).toMatchObject({
      id: changeId,
      userId,
      userName: "Anja Kern",
      agentId,
      agentName: "Planner",
      rowId,
      rowLabel: "B",
      undoneBy: undoId,
      cells: [
        { columnId: title.id, name: title.name, before: "A", after: "B" },
      ],
      columns: [],
    });
    expect(result[1]).toMatchObject({
      operation: "columns",
      undoOf: changeId,
      columns: [{ before: score, after: renamed }, { after: notes }],
    });
    expect(result[1]?.agentId).toBeUndefined();
    expect(history.eq).toHaveBeenCalledWith("table_id", target.tableId);
    expect(history.range).toHaveBeenCalledWith(50, 59);
    expect(history.order).toHaveBeenCalledWith("ordinal", {
      ascending: false,
    });
    expect(tables.visible_database_rows.select).not.toHaveBeenCalled();
    await getDatabaseChanges(target, options);
    expect(history.range).toHaveBeenCalledWith(0, 49);
  });

  it("uses row ownership for restricted history, including changes by administrators and deleted rows", async () => {
    const { options, history, tables, rpc } = setup([
      {
        ...entry,
        operation: "delete",
        user_id: crypto.randomUUID(),
        user_name: "Administrator",
      },
    ]);
    options.claims = [
      { organization_id: "other", role: "workspace-admin" },
      { organization_id: "workspace", role: "editor" },
    ];
    tables.visible_database_tables.maybeSingle.mockResolvedValue({
      data: { columns: [title], own_rows_only: true },
    });
    const result = await getDatabaseChanges(
      { ...target, scope: "rows", offset: 10, limit: 5 },
      options,
    );
    expect(result[0]).toMatchObject({
      operation: "delete",
      userName: "Administrator",
    });
    expect(history.select.mock.calls[0][0]).toContain(
      "database_tables!inner(database_id,own_rows_only)",
    );
    expect(history.eq).toHaveBeenCalledWith(
      "database_tables.database_id",
      target.databaseId,
    );
    expect(history.eq).toHaveBeenCalledWith(
      "database_tables.own_rows_only",
      true,
    );
    expect(history.eq).toHaveBeenCalledWith("row_owner_id", userId);
    expect(history.eq).not.toHaveBeenCalledWith("user_id", userId);
    expect(history.range).toHaveBeenCalledWith(10, 14);
    expect(tables.visible_database_rows.select).not.toHaveBeenCalled();
    history.eq.mockClear();
    await undoDatabaseChange(request, options);
    expect(history.eq).toHaveBeenCalledWith("row_owner_id", userId);
    expect(rpc.mock.lastCall![1]).toMatchObject({
      p_workspace_admin: false,
      p_user_id: userId,
    });
    await getDatabaseChanges(target, options);
    expect(history.or).toHaveBeenCalledWith(
      `operation.eq.columns,row_owner_id.eq.${userId}`,
    );
    history.eq.mockClear();
    history.or.mockClear();
    await getDatabaseChanges({ ...target, scope: "columns" }, options);
    expect(history.eq).toHaveBeenCalledWith("operation", "columns");
    expect(history.eq).not.toHaveBeenCalledWith("row_owner_id", userId);
    expect(history.or).not.toHaveBeenCalled();
  });
  it("requires the shared setting to still hold for unfiltered editor history and leaves admins unrestricted", async () => {
    const { options, tables, history } = setup();
    const editor = {
      ...options,
      claims: [{ organization_id: "workspace", role: "editor" as const }],
    };
    await getDatabaseChanges({ ...target, scope: "rows" }, editor);
    expect(history.is).toHaveBeenCalledWith("database_tables.row_access", null);
    expect(history.eq).toHaveBeenCalledWith(
      "database_tables.own_rows_only",
      false,
    );
    expect(history.eq).not.toHaveBeenCalledWith("row_owner_id", userId);
    tables.visible_database_tables.maybeSingle.mockResolvedValue({
      data: { columns: [title], own_rows_only: true },
    });
    for (const claims of [options.claims, "admin" as const]) {
      await getDatabaseChanges(target, { ...options, claims });
    }
    expect(history.or).not.toHaveBeenCalled();
    expect(history.eq).not.toHaveBeenCalledWith("row_owner_id", userId);
  });

  it("allows writes and undo from older chats with non-UUID activity IDs", async () => {
    const { options, rpc } = setup();
    options.activityId = "legacyChatId";
    await updateRow({ ...target, rowId, values: { [title.id]: "C" } }, options);
    await undoDatabaseChange(request, options);
    expect(rpc).toHaveBeenCalledTimes(2);
    for (const [, args] of rpc.mock.calls)
      expect(args).toMatchObject({
        p_activity_id: undefined,
        p_agent_id: agentId,
      });
  });

  it("binds actor IDs to the session and lets the database invert its own patch", async () => {
    const { options, rpc, history } = setup();
    options.activityId = crypto.randomUUID();
    await updateRow({ ...target, rowId, values: { [title.id]: "C" } }, options);
    await saveColumn(
      { ...target, expectedColumn: title, column: { ...title, name: "New" } },
      options,
    );
    const forged = {
      ...request,
      userId: crypto.randomUUID(),
      agentId: "other",
      activityId: crypto.randomUUID(),
      values: { [title.id]: "forged" },
    };
    options.notifyDatabaseChange = vi.fn();
    await expect(undoDatabaseChange(forged, options)).resolves.toEqual({
      id: undoId,
    });
    for (const [, args] of rpc.mock.calls)
      expect(args).toMatchObject({ p_user_id: userId, p_agent_id: agentId });
    expect(history.neq).toHaveBeenCalledWith("operation", "columns");
    expect(history.eq).toHaveBeenCalledWith("id", changeId);
    expect(history.is).toHaveBeenCalledWith("undone_by", null);
    expect(rpc).toHaveBeenLastCalledWith("change_database_row", {
      p_activity_id: options.activityId,
      p_agent_id: agentId,
      p_user_id: userId,
      p_database_id: target.databaseId,
      p_table_id: target.tableId,
      p_row_id: rowId,
      p_undo_of: changeId,
      p_operation: "undo",
      p_workspace_admin: true,
      p_columns: [title],
    });
    rpc.mockResolvedValue({ error: { message: "DATABASE_ROW_LOCKED" } });
    await expect(undoDatabaseChange(request, options)).rejects.toThrow(
      "DATABASE_ROW_LOCKED",
    );
    expect(options.notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(
      target.databaseId,
    );
  });

  it("rejects absent, wrong-scope, and incompatible history without mutating", async () => {
    for (const { options, rpc } of [
      setup([]),
      setup([schemaEntry([], [title])]),
      setup([entry], [{ ...title, type: "date" }]),
      setup([entry], []),
      setup(
        [
          {
            ...entry,
            cells: [
              {
                ...entry.cells[0],
                type: "link",
                targetTableId: target.tableId,
                before: rowId,
              },
            ],
          },
        ],
        [{ ...title, type: "link", targetTableId: crypto.randomUUID() }],
      ),
      setup(
        [
          {
            ...entry,
            cells: [{ ...entry.cells[0], type: "number", before: -1 }],
          },
        ],
        [{ ...title, type: "number", min: 0 }],
      ),
    ]) {
      await expect(undoDatabaseChange(request, options)).rejects.toThrow(
        "DATABASE_CHANGED",
      );
      expect(rpc).not.toHaveBeenCalled();
    }
  });

  it("reverses a schema edit without rolling back unrelated columns and checks stored values", async () => {
    const renamed = { ...title, name: "Film" };
    const { options, rpc, history } = setup(
      [schemaEntry([title, score], [renamed])],
      [renamed, notes],
      { [title.id]: "M" },
    );
    options.notifyDatabaseChange = vi.fn();
    rpc.mockResolvedValue({ data: undoId });
    await expect(undoDatabaseChange(undoColumns, options)).resolves.toEqual({
      id: undoId,
    });
    expect(history.eq).toHaveBeenCalledWith("operation", "columns");
    expect(rpc).toHaveBeenCalledWith("replace_database_columns", {
      p_agent_id: agentId,
      p_user_id: userId,
      p_database_id: target.databaseId,
      p_table_id: target.tableId,
      p_revision: revision,
      p_undo_of: changeId,
      p_columns: [title, score, notes],
    });
    rpc.mockResolvedValue({ error: { message: "secret" } });
    await expect(undoDatabaseChange(undoColumns, options)).rejects.toThrow(
      "DATABASE_SAVE_FAILED",
    );
    expect(options.notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(
      target.databaseId,
    );
  });

  it("removes a paired date/time addition together and restores an initial column", async () => {
    const time: DatabaseColumn = { ...title, type: "time" };
    const date: DatabaseColumn = {
      ...score,
      type: "date",
      timeColumnId: time.id,
    };
    for (const [before, after] of [
      [[], [date, time]],
      [[title], []],
    ] as [DatabaseColumn[], DatabaseColumn[]][]) {
      const { options, rpc } = setup(
        [schemaEntry(before, after)],
        [...after, notes],
      );
      rpc.mockResolvedValue({ data: undoId });
      await undoDatabaseChange(undoColumns, options);
      expect(rpc).toHaveBeenCalledWith(
        "replace_database_columns",
        expect.objectContaining({ p_columns: [...before, notes] }),
      );
    }
  });

  it("guards later definition changes and data that no longer fit the old column", async () => {
    const renamed = { ...title, name: "Film" };
    for (const { options, rpc } of [
      setup([schemaEntry([title], [renamed])], [title]),
      setup([schemaEntry([title], [])], [{ ...notes, name: title.name }]),
      setup([schemaEntry([{ ...score, max: 1 }], [score])], [score], {
        [score.id]: 4,
      }),
      setup([schemaEntry([{ ...score, type: "text" }], [score])], [score], {
        [score.id]: 2,
      }),
    ]) {
      await expect(undoDatabaseChange(undoColumns, options)).rejects.toThrow(
        "DATABASE_CHANGED",
      );
      expect(rpc).not.toHaveBeenCalled();
    }
  });
});
