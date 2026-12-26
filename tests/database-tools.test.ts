import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { DatabaseMount } from "../packages/database/src/agent/_types";
import type { DatabaseRow } from "../packages/database/src/database/_types";
import { agentSchema } from "../packages/database/src/agent/_schemas";
import { requireDatabaseMounts } from "../packages/database/src/agent/requireDatabaseMounts";
import { createPlatformTools } from "../packages/realtime/src/platform/tools";
import type { PlatformContext } from "../packages/realtime/src/platform/registry";
import { AgentToolSession } from "../apps/realtime/src/chat/AgentToolSession";
import { query } from "./helpers/supabase";
import { platformPreviewAgent } from "../apps/web/.storybook/platform-tool-fixtures";

const notifyDatabaseChange = vi.hoisted(() => vi.fn());
vi.mock(
  "@schornio/aibox-realtime/documents/database/notifyDatabaseChange",
  () => ({
    notifyDatabaseChange,
  }),
);
beforeEach(() => {
  notifyDatabaseChange.mockClear();
});

const databaseId = crypto.randomUUID();
const activityId = crypto.randomUUID();
const tableId = crypto.randomUUID();
const rowId = crypto.randomUUID();
const target = { databaseId, tableId };
const databaseUrl = `/app/databases/${databaseId}`;
const tableUrl = `${databaseUrl}?table=${tableId}`;
const other = crypto.randomUUID();
const title = crypto.randomUUID();
const rating = crypto.randomUUID();
const watched = crypto.randomUUID();
const genres = crypto.randomUUID();
const poster = crypto.randomUUID();
const visitDate = crypto.randomUUID();
const visitTime = crypto.randomUUID();
const columns = [
  { id: title, type: "text", name: "Film" },
  { id: rating, type: "rating", name: "Sterne", halfStars: true },
  { id: watched, type: "checkbox", name: "Gesehen" },
  {
    id: genres,
    type: "select",
    name: "Genre",
    options: ["Drama", "Komödie"],
    multiple: true,
  },
  { id: poster, type: "attachment", name: "Poster" },
  { id: visitDate, type: "date", name: "Besuch", timeColumnId: visitTime },
  { id: visitTime, type: "time", name: "Beginn" },
];
const db = {
  id: databaseId,
  name: "Filmtagebuch",
  organization_id: "cinema",
  description: "",
  database_tables: [{ id: tableId, name: "Filme" }],
};
const mount: DatabaseMount = {
  id: crypto.randomUUID(),
  databaseId,
  tableId,
  permission: "confirm-write",
};
function setup(
  claims: PlatformContext["claims"] = "admin",
  level: PlatformContext["level"] = "admin",
  editorsReadOnly = false,
) {
  const tables = [
    {
      id: tableId,
      name: "Filme",
      views: [] as unknown[],
      columns,
      own_rows_only: true,
      editors_read_only: editorsReadOnly,
    },
    {
      id: other,
      name: "Private",
      columns: [],
      own_rows_only: false,
      editors_read_only: false,
    },
  ];
  const rows: (DatabaseRow & {
    lock_user_id?: string;
    lock_expires_at?: string;
    owner_id?: string;
    owner_name?: string;
  })[] = [
    {
      id: rowId,
      values: { [title]: "M", [rating]: 4.5 },
      lock_user_id: "private-user",
      lock_expires_at: new Date(Date.now() + 60_000).toISOString(),
      owner_id: "private-owner",
      owner_name: "private name",
    },
    { id: crypto.randomUUID(), values: { [title]: "Metropolis" } },
  ];
  const rpc = vi.fn().mockResolvedValue({ data: {}, error: null });
  const upload = vi.fn().mockResolvedValue({ error: null });
  const download = vi.fn();
  const createSignedUrl = vi.fn().mockResolvedValue({
    data: { signedUrl: "https://storage.test/private?token=server-only" },
  });
  const liveCell = vi.fn().mockResolvedValue({
    data: { id: rowId, owner_id: "another-user", database_tables: tables[0] },
  });
  const supabase = {
    rpc: vi.fn(),
    from: vi.fn((table: string) => {
      switch (table) {
        case "visible_workspace_databases":
          return query({
            data: { organization_id: db.organization_id, revision: databaseId },
          });
        case "workspace_databases": {
          const q = query({
            data: [
              {
                ...db,
                database_tables: editorsReadOnly ? tables : db.database_tables,
              },
            ],
          });
          q.maybeSingle.mockReturnValue(query({ data: db }));
          return q;
        }
        case "visible_database_tables": {
          const q = query({ data: tables });
          q.maybeSingle.mockReturnValue(query({ data: tables[0] }));
          return q;
        }
        case "visible_database_rows": {
          const result = { data: rows };
          const q = query(result);
          q.contains = vi.fn(() => q);
          q.maybeSingle = liveCell;
          q.eq.mockImplementation((field: string, value: string) => {
            if (field === "id")
              result.data = result.data.filter((row) => row.id === value);
            return q;
          });
          q.range.mockImplementation((start: number, end: number) => {
            result.data = result.data.slice(start, end + 1);
            return q;
          });
          return q;
        }
        default:
          throw new Error(table);
      }
    }),
  };
  const privileged = vi.fn(() => query({ data: { id: databaseId } }));
  const context = {
    level,
    claims,
    userId: "viewer",
    supabase,
    supabaseServiceRole: {
      rpc,
      from: privileged,
      storage: { from: vi.fn(() => ({ upload, download, createSignedUrl })) },
    },
    websocketProvider: {},
    serverToken: "Worker test",
  } as unknown as PlatformContext;
  const platform = createPlatformTools(context);
  const call = (name: string, input: unknown = {}) =>
    platform.find((tool) => tool.name === name)!.execute(input);
  const authorizeTools = vi.fn().mockResolvedValue({ claims, level, supabase });
  const session = (
    databaseMounts: DatabaseMount[],
    platformAccess = false,
    ceiling: PlatformContext["level"] = "workspace",
  ) =>
    new AgentToolSession(
      activityId,
      "agent",
      {
        id: "role",
        prompt: "",
        documentRepositoryMounts: [],
        databaseMounts,
        toolPlatformAccess: { active: platformAccess, level: ceiling },
      },
      {
        ...context,
        userClaims: claims,
        authorizeTools,
        abortSignal: new AbortController().signal,
      },
    );
  return {
    authorizeTools,
    context,
    tables,
    rows,
    call,
    platform,
    session,
    supabase,
    rpc,
    privileged,
    upload,
    download,
    createSignedUrl,
    liveCell,
  };
}

const execute = (tools: any, name: string, input: unknown = {}) => {
  const tool = tools["database-" + name];
  return tool.execute(tool.inputSchema.parse(input), { messages: [] });
};

describe("connected agent databases", () => {
  it("uses a freshly authorized client on every mounted operation and honors revoked writes", async () => {
    const { session, authorizeTools, rpc } = setup();
    await using chat = session([mount]);
    const tools = await chat.tools();
    const scoped = setup([{ organization_id: "cinema", role: "user" }], "user");
    scoped.rows.length = 0;
    authorizeTools.mockResolvedValue(scoped.context);
    expect(await execute(tools, "read", target)).toMatchObject({ rows: [] });
    expect((await execute(tools, "list"))[0].tables[0].permission).toBe(
      "read-only",
    );
    await expect(
      execute(tools, "delete-row", { ...target, rowId }),
    ).rejects.toThrow("Database operation failed");
    expect(authorizeTools).toHaveBeenCalledTimes(3);
    expect(authorizeTools).toHaveBeenCalledWith();
    expect(rpc).not.toHaveBeenCalled();
    expect(notifyDatabaseChange).not.toHaveBeenCalled();
    expect(scoped.rpc).not.toHaveBeenCalled();
  });

  it("binds platform tools to the role ceiling and rechecks authorization after discovery", async () => {
    const { session, authorizeTools, supabase, rpc } = setup();
    await using chat = session([], true, "editor");
    const tools = await chat.tools();
    const scoped = setup([{ organization_id: "cinema", role: "user" }], "user");
    scoped.rows.length = 0;
    authorizeTools.mockResolvedValue(scoped.context);
    const call = (name: string, input: unknown) =>
      (tools[name] as any).execute(input);
    expect(await call("platform_database_rows", target)).toMatchObject({
      rows: [],
    });
    await expect(call("platform_database_changes", target)).rejects.toThrow(
      "PLATFORM_OPERATION_FAILED",
    );
    await expect(
      call("platform_database_row_delete", { ...target, rowId }),
    ).rejects.toThrow("PLATFORM_OPERATION_FAILED");
    expect(authorizeTools).toHaveBeenCalledTimes(3);
    expect(authorizeTools).toHaveBeenCalledWith("editor");
    expect(supabase.from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("requires consent before a role with database grants delegates to another agent's policy", () => {
    const { context } = setup();
    const policy = {
      user: "auto",
      editor: "auto",
      workspace: "ask",
      admin: "off",
    } as const;
    for (const hasDatabaseMounts of [true, false]) {
      const tools = createPlatformTools({
        ...context,
        approvals: policy,
        hasDatabaseMounts,
      });
      const approval = (name: string) =>
        tools.find((tool) => tool.name === name)?.approval?.({});
      for (const name of [
        "platform_chat_send",
        "platform_chat_voice_send",
        "platform_chat_submit_batch",
        "platform_chat_retry",
      ]) {
        expect(approval(name)).toBe(hasDatabaseMounts ? "ask" : "auto");
      }
      expect(approval("platform_chat_read")).toBe("auto");
    }
    const disabled = createPlatformTools({
      ...context,
      hasDatabaseMounts: true,
      approvals: { ...policy, user: "off" },
    });
    expect(disabled.some((tool) => tool.name === "platform_chat_send")).toBe(
      false,
    );
  });

  it("limits both discovery and execution to the explicitly connected table, including when platform access is enabled", async () => {
    const { session, rpc } = setup();
    await using chat = session([mount], true);
    const tools = await chat.tools();
    expect(tools).toHaveProperty("platform_agents_list");
    expect(
      Object.keys(tools).some((name) => name.startsWith("platform_database")),
    ).toBe(false);
    const listing = await execute(tools, "list");
    expect(listing).toEqual([
      {
        appUrl: databaseUrl,
        databaseId,
        name: db.name,
        tables: [
          {
            appUrl: tableUrl,
            tableId,
            name: "Filme",
            editorsReadOnly: false,
            ownRowsOnly: true,
            columns,
            permission: "confirm-write",
          },
        ],
      },
    ]);
    expect(JSON.stringify(listing)).not.toContain("Metropolis");
    const approval: any = await chat.toolApproval();
    for (const action of ["add", "update", "delete"]) {
      const decide = approval["database-" + action + "-row"];
      expect(decide(target)).toBe("user-approval");
      expect(decide({ ...target, tableId: other })).toBe("denied");
      expect(decide({})).toBe("denied");
    }
    await expect(
      execute(tools, "read", { ...target, tableId: other }),
    ).rejects.toThrow("outside");
    await expect(
      execute(tools, "delete-row", { ...target, rowId, databaseId: other }),
    ).rejects.toThrow("outside");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("limits an editor's approval prompts to writable tables on a whole-database mount", async () => {
    const { session, rpc } = setup(
      [{ organization_id: "cinema", role: "editor" }],
      "editor",
      true,
    );
    await using restricted = session([mount]);
    expect(Object.keys(await restricted.tools())).toEqual([
      "database-list",
      "database-read",
    ]);
    await using mixed = session([{ ...mount, tableId: undefined }]);
    const tools = await mixed.tools();
    expect((await execute(tools, "list"))[0].tables).toMatchObject([
      {
        tableId,
        editorsReadOnly: true,
        ownRowsOnly: true,
        permission: "read-only",
      },
      { tableId: other, editorsReadOnly: false, permission: "confirm-write" },
    ]);
    const approvals: any = await mixed.toolApproval();
    expect(approvals["database-add-row"](target)).toBe("denied");
    expect(approvals["database-add-row"]({ ...target, tableId: other })).toBe(
      "user-approval",
    );
    await expect(
      execute(tools, "delete-row", { ...target, rowId }),
    ).rejects.toThrow("outside");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("keeps administrator writes subject to their own agent grant on protected tables", async () => {
    const admin = setup(
      [{ organization_id: "cinema", role: "workspace-admin" }],
      "workspace",
      true,
    );
    await using chat = admin.session([mount]);
    const tools = await chat.tools();
    const approvals: any = await chat.toolApproval();
    expect(approvals["database-delete-row"](target)).toBe("user-approval");
    await execute(tools, "delete-row", { ...target, rowId });
    expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(databaseId);
    expect(admin.rpc).toHaveBeenCalledWith(
      "change_database_row",
      expect.objectContaining({ p_workspace_admin: true }),
    );
    const editor = setup(
      [{ organization_id: "cinema", role: "editor" }],
      "editor",
      true,
    );
    await using readOnly = editor.session([
      { ...mount, permission: "read-only" },
    ]);
    expect(Object.keys(await readOnly.tools())).toEqual([
      "database-list",
      "database-read",
    ]);
  });

  it("honors table-specific writes, string conversions, partial cells and row IDs", async () => {
    const { session, rpc } = setup();
    await using chat = session([
      { ...mount, permission: "write" },
      { ...mount, id: other, tableId: other, permission: "read-only" },
    ]);
    const tools = await chat.tools();
    const approvals: any = await chat.toolApproval();
    expect(approvals["database-add-row"](target)).toBe("approved");
    expect(
      approvals["database-delete-row"]({ ...target, tableId: other }),
    ).toBe("denied");
    await expect(
      execute(tools, "delete-row", { ...target, tableId: other, rowId }),
    ).rejects.toThrow("outside");
    const added = await execute(tools, "add-row", {
      ...target,
      activityId: crypto.randomUUID(),
      cells: [
        { column: "Film", value: "M" },
        { column: "Sterne", value: "4.5" },
        { column: watched, value: "true" },
        { column: "Genre", value: "Drama" },
        { column: "Besuch", value: "2027-01-02" },
        { column: "Beginn", value: "00:00" },
      ],
    });
    expect(z.uuid().safeParse(added.rowId).success).toBe(true);
    expect(added.appUrl).toBe(tableUrl);
    expect(rpc).toHaveBeenLastCalledWith(
      "change_database_row",
      expect.objectContaining({
        p_database_id: databaseId,
        p_table_id: tableId,
        p_row_id: added.rowId,
        p_operation: "add",
        p_user_id: "viewer",
        p_agent_id: "agent",
        p_activity_id: activityId,
        p_values: {
          [title]: "M",
          [rating]: 4.5,
          [watched]: true,
          [genres]: ["Drama"],
          [visitDate]: "2027-01-02",
          [visitTime]: "00:00",
        },
      }),
    );
    const saved = { ...target, ...added };
    expect(
      await execute(tools, "update-row", {
        ...saved,
        cells: [{ column: rating, value: null }],
      }),
    ).toEqual(added);
    expect(rpc).toHaveBeenLastCalledWith(
      "change_database_row",
      expect.objectContaining({
        p_operation: "update",
        p_values: { [rating]: null },
      }),
    );
    expect(
      await execute(tools, "delete-row", {
        ...saved,
        lockToken: crypto.randomUUID(),
      }),
    ).toEqual(added);
    expect(rpc).toHaveBeenLastCalledWith(
      "change_database_row",
      expect.objectContaining({
        p_operation: "delete",
        p_token: undefined,
      }),
    );
  });

  it("uses the caller's effective rights and filters lock identities and pages", async () => {
    const { session } = setup([{ organization_id: "cinema", role: "user" }]);
    await using chat = session([
      { ...mount, tableId: undefined, permission: "write" },
    ]);
    const tools = await chat.tools();
    expect(Object.keys(tools)).toEqual(["database-list", "database-read"]);
    expect((await execute(tools, "list"))[0].tables).toMatchObject([
      { tableId, permission: "read-only" },
      { tableId: other, permission: "read-only" },
    ]);
    const result = await execute(tools, "read", {
      ...target,
      limit: 1,
      rowViewer: { claims: "admin", userId: "forged" },
    });
    expect(result.appUrl).toBe(tableUrl);
    expect(result).not.toHaveProperty("rowAccess");
    expect(result.nextOffset).toBe(1);
    expect(result.rows).toEqual([
      { rowId, values: { [title]: "M", [rating]: 4.5 }, locked: true },
    ]);
    expect(
      await execute(tools, "read", { ...target, search: "METRO" }),
    ).toMatchObject({ rows: [{ values: { [title]: "Metropolis" } }] });
    const filters = [{ columnId: rating, operator: "isEmpty" }];
    expect(await execute(tools, "read", { ...target, filters })).toMatchObject({
      rows: [{ values: { [title]: "Metropolis" } }],
    });
    expect(
      (await execute(tools, "read", { ...target, filters, rowId })).rows,
    ).toEqual([]);
    expect(
      (await execute(tools, "read", { ...target, rowId: other })).rows,
    ).toEqual([]);
  });

  it("honors AND precedence and explicit grouping in connected table reads", async () => {
    const { session, rows } = setup();
    await using chat = session([{ ...mount, permission: "read-only" }]);
    const tools = await chat.tools();
    const first = { columnId: title, operator: "equals", value: "M" };
    const second = { ...first, join: "or", value: "Metropolis" };
    const unrated = { columnId: rating, operator: "isEmpty" };
    expect(
      await execute(tools, "read", {
        ...target,
        filters: [first, second, unrated],
      }),
    ).toMatchObject({ rows: [{ rowId }, { rowId: rows[1]!.id }] });
    const filters = [{ ...first, open: 1 }, { ...second, close: 1 }, unrated];
    expect(await execute(tools, "read", { ...target, filters })).toMatchObject({
      rows: [{ rowId: rows[1]!.id }],
    });
    expect(
      await execute(tools, "read", { ...target, filters, rowId }),
    ).toMatchObject({
      rows: [],
    });
  });

  it("denies hidden databases and fails closed on malformed cells or a locked row", async () => {
    const { session, supabase, rpc } = setup();
    supabase.from.mockReturnValueOnce(query({ data: [] }));
    await using inaccessible = session([mount], true);
    expect(
      Object.keys(await inaccessible.tools()).some((name) =>
        name.includes("database"),
      ),
    ).toBe(false);
    await using chat = session([mount]);
    const tools = await chat.tools();
    const cell = { column: title, value: "Test" };
    for (const cells of [
      [cell, cell],
      [{ column: "Unknown", value: 1 }],
      [{ column: "Sterne", value: 8 }],
    ]) {
      await expect(
        execute(tools, "add-row", { ...target, cells }),
      ).rejects.toThrow("operation failed");
    }
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ error: { message: "DATABASE_ROW_LOCKED" } });
    await expect(
      execute(tools, "delete-row", { ...target, rowId }),
    ).rejects.toThrow("row locks");
    supabase.from.mockReturnValueOnce(
      query({ error: new Error("internal-secret") }),
    );
    await expect(execute(tools, "list")).rejects.toThrow(
      "Could not load connected databases",
    );
  });

  it("rejects ambiguous database and table grants, invalid references, and cross-database references on save", async () => {
    const { context } = setup();
    const agent = (databaseMounts: DatabaseMount[]) => ({
      ...platformPreviewAgent,
      roles: [{ ...platformPreviewAgent.roles[0]!, databaseMounts }],
    });
    const all = { ...mount, id: other, tableId: undefined };
    expect(agentSchema.safeParse(agent([mount])).success).toBe(true);
    expect(agentSchema.safeParse(agent([all])).success).toBe(true);
    for (const grants of [
      [{ ...all, tableIds: [tableId] }],
      [all, mount],
      [mount, all],
      [mount, { ...mount, id: other }],
      [mount, { ...mount, tableId: other }],
    ]) {
      expect(agentSchema.safeParse(agent(grants)).success).toBe(false);
    }
    await requireDatabaseMounts(agent([mount]), context);
    await requireDatabaseMounts(agent([all]), context);
    for (const stale of [
      { ...mount, tableId: other },
      { ...mount, databaseId: other },
    ])
      await expect(
        requireDatabaseMounts(agent([stale]), context),
      ).rejects.toThrow("DATABASE_UNAVAILABLE");
  });
});

describe("platform database operations", () => {
  it("keeps historical data and schema undo within the caller's approval ceiling", async () => {
    const user = setup("admin", "user");
    const editor = setup("admin", "editor");
    const admin = setup("admin", "workspace");
    const changeId = crypto.randomUUID();
    const change = {
      id: changeId,
      operation: "columns",
      row_id: null,
      row_label: null,
      created_at: "2026-04-04T14:12:07Z",
      user_id: crypto.randomUUID(),
      user_name: "Frida",
      agent_id: "cinema",
      agent_name: "Kinoassistent",
      cells: [],
      columns_before: columns.filter((column) => column.id !== poster),
      columns_after: columns,
      undo_of: null,
      undone_by: null,
    };
    expect(
      user.platform.some((tool) => tool.name === "platform_database_changes"),
    ).toBe(false);
    expect(
      editor.platform.some(
        (tool) => tool.name === "platform_database_column_undo",
      ),
    ).toBe(false);
    const history = query({ data: [change] });
    editor.privileged.mockReturnValue(history);
    expect(
      await editor.call("platform_database_changes", { ...target, offset: 50 }),
    ).toMatchObject([
      {
        id: changeId,
        userName: "Frida",
        agentName: "Kinoassistent",
        columns: [{ after: { id: poster } }],
      },
    ]);
    expect(history.range).toHaveBeenCalledWith(50, 99);
    await expect(
      editor.call("platform_database_row_undo", {
        ...target,
        changeId,
        scope: "columns",
      }),
    ).rejects.toThrow("DATABASE_CHANGED");
    expect(history.neq).toHaveBeenCalledWith("operation", "columns");
    expect(editor.rpc).not.toHaveBeenCalled();

    admin.context.agentId = "current-agent";
    admin.privileged.mockReturnValueOnce(history);
    const reversal = crypto.randomUUID();
    admin.rpc.mockResolvedValueOnce({ data: reversal });
    expect(
      await admin.call("platform_database_column_undo", {
        ...target,
        changeId,
        agentId: "forged",
      }),
    ).toEqual({ id: reversal });
    expect(admin.rpc).toHaveBeenCalledWith(
      "replace_database_columns",
      expect.objectContaining({
        p_columns: change.columns_before,
        p_user_id: "viewer",
        p_agent_id: "current-agent",
        p_undo_of: changeId,
      }),
    );
    editor.privileged.mockReturnValueOnce(
      query({
        data: [
          {
            ...change,
            operation: "update",
            row_id: rowId,
            columns_before: [],
            columns_after: [],
            cells: [
              {
                columnId: title,
                name: "Film",
                before: "Metropolis",
                after: "M",
                type: "text",
                targetTableId: null,
              },
            ],
          },
        ],
      }),
    );
    editor.rpc.mockResolvedValueOnce({ data: { changeId: reversal } });
    expect(
      await editor.call("platform_database_row_undo", {
        ...target,
        changeId,
        userId: "forged",
        agentId: "forged",
      }),
    ).toEqual({ id: reversal });
    expect(editor.rpc).toHaveBeenCalledWith(
      "change_database_row",
      expect.objectContaining({
        p_operation: "undo",
        p_user_id: "viewer",
        p_agent_id: undefined,
        p_undo_of: changeId,
      }),
    );
  });
  it("searches filenames and options beyond a page and resumes at the next matching row", async () => {
    const { call, rows } = setup();
    for (let index = 0; index < 100; index++)
      rows.push({ id: crypto.randomUUID(), values: { [title]: "Titel" } });
    const fileRow = crypto.randomUUID();
    const optionRow = crypto.randomUUID();
    rows.push(
      {
        id: fileRow,
        values: {
          [poster]: [
            { name: "Drama.jpg", type: "image/jpeg", path: "file", size: 12 },
          ],
        },
      },
      { id: crypto.randomUUID(), values: { [title]: "Ohne Genre" } },
      { id: optionRow, values: { [genres]: ["Drama"] } },
    );
    const input = { ...target, search: "DRAMA", limit: 1 };
    expect(await call("platform_database_rows", input)).toMatchObject({
      rows: [{ rowId: fileRow }],
      nextOffset: 104,
    });
    expect(
      await call("platform_database_rows", { ...input, offset: 104 }),
    ).toMatchObject({ rows: [{ rowId: optionRow }], nextOffset: undefined });
  });
  it.each([
    {
      expression: "implicit AND",
      search: undefined,
      filters: [
        { columnId: title, operator: "contains", value: "m" },
        { columnId: rating, operator: "gte", value: 4.5 },
      ],
    },
    {
      expression: "M OR (five stars AND (Faust OR Mabuse))",
      search: "m",
      filters: [
        { columnId: title, operator: "equals", value: "M" },
        { columnId: rating, operator: "equals", value: 5, join: "or", open: 1 },
        { columnId: title, operator: "equals", value: "Faust", open: 1 },
        {
          columnId: title,
          operator: "equals",
          value: "Mabuse",
          join: "or",
          close: 2,
        },
      ],
    },
  ])(
    "applies $expression before pagination and combines it with search",
    async ({ filters, search }) => {
      const { call, rows } = setup("admin", "user");
      for (let index = 0; index < 100; index++)
        rows.push({
          id: crypto.randomUUID(),
          values: { [title]: "Faust", [rating]: 5 },
        });
      const next = crypto.randomUUID();
      rows.push(
        { id: next, values: { [title]: "Mabuse", [rating]: 5 } },
        {
          id: crypto.randomUUID(),
          values: { [title]: "Mabuse", [rating]: 4 },
        },
      );
      const input = { ...target, filters, search, limit: 1 };
      expect(await call("platform_database_rows", input)).toMatchObject({
        rows: [{ rowId }],
        nextOffset: 102,
      });
      expect(
        await call("platform_database_rows", { ...input, offset: 102 }),
      ).toMatchObject({ rows: [{ rowId: next }], nextOffset: undefined });
      expect(
        await call("platform_database_rows", { ...input, search: "MAB" }),
      ).toMatchObject({ rows: [{ rowId: next }], nextOffset: undefined });
    },
  );
  it("rejects unknown columns and incompatible filters before reading rows", async () => {
    const { call, supabase } = setup();
    await expect(
      call("platform_database_rows", {
        ...target,
        filters: [{ columnId: title, operator: "isEmpty", open: 1 }],
      }),
    ).rejects.toThrow();
    expect(supabase.from).not.toHaveBeenCalled();
    for (const filter of [
      { columnId: other, operator: "isEmpty" },
      { columnId: rating, operator: "contains", value: "4" },
      { columnId: watched, operator: "equals", value: "true" },
    ]) {
      await expect(
        call("platform_database_rows", { ...target, filters: [filter] }),
      ).rejects.toThrow("DATABASE_INVALID_FILTER");
    }
    expect(supabase.from).not.toHaveBeenCalledWith("visible_database_rows");
  });
  it("pages only visible Kanban IDs and moves a writable card before an anchor through the same operation as the app", async () => {
    const viewId = crypto.randomUUID(),
      groupColumnId = crypto.randomUUID();
    const viewer = setup([{ organization_id: "cinema", role: "user" }], "user");
    const board = { ...target, viewId };
    const appUrl = tableUrl + "&view=" + viewId;
    const anchor = viewer.rows[1]!.id;
    const columnOrder = ["Ready", null, "Idea"];
    viewer.supabase.rpc.mockImplementation(async (name: string) => ({
      data: name === "database_kanban_columns" ? columnOrder : [anchor, rowId],
    }));
    expect(
      await viewer.call("platform_database_kanban_order", {
        ...board,
        limit: 1,
      }),
    ).toEqual({ appUrl, columnOrder, nextOffset: 1, rowIds: [anchor] });
    expect(
      await viewer.call("platform_database_kanban_order", {
        ...board,
        offset: 1,
      }),
    ).toEqual({ appUrl, columnOrder, rowIds: [rowId] });
    expect(viewer.supabase.rpc).toHaveBeenCalledWith("database_kanban_order", {
      p_database_id: databaseId,
      p_table_id: tableId,
      p_view_id: viewId,
    });
    expect(viewer.platform.map((tool) => tool.name)).not.toContain(
      "platform_database_kanban_move",
    );
    expect(viewer.rpc).not.toHaveBeenCalled();
    const { call, tables, context, rows, rpc } = setup(
      [{ organization_id: "cinema", role: "editor" }],
      "editor",
    );
    const table = tables[0]!;
    table.columns = [
      ...columns,
      {
        id: groupColumnId,
        name: "Status",
        type: "select",
        multiple: false,
        options: ["Idea", "Ready"],
      },
    ];
    table.views = [{ kind: "kanban", name: "Plan", id: viewId, groupColumnId }];
    context.activityId = activityId;
    context.agentId = "agent";
    rows[0]!.lock_user_id = undefined;
    const move = {
      ...board,
      rowId,
      expectedValues: { [groupColumnId]: null },
      values: { [groupColumnId]: null },
    };
    await expect(call("platform_database_kanban_move", move)).rejects.toThrow();
    await expect(
      call("platform_database_kanban_move", {
        ...move,
        beforeRowId: crypto.randomUUID(),
      }),
    ).rejects.toThrow("DATABASE_CHANGED");
    expect(rpc).not.toHaveBeenCalled();
    const beforeRowId = rows[1]!.id;
    expect(
      await call("platform_database_kanban_move", { ...move, beforeRowId }),
    ).toEqual({ appUrl, id: rowId });
    expect(rpc).toHaveBeenCalledExactlyOnceWith(
      "move_database_kanban_card",
      expect.objectContaining({
        p_activity_id: activityId,
        p_agent_id: "agent",
        p_before_row_id: beforeRowId,
        p_view_id: viewId,
        p_row_id: rowId,
        p_expected_values: rows[0]!.values,
        p_values: move.values,
        p_workspace_admin: false,
      }),
    );
    expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(databaseId);
  });
  it("moves only Gantt tasks through the editor-scoped schedule tool", async () => {
    const tool = "platform_database_gantt_move";
    const reader = setup([{ organization_id: "cinema", role: "user" }], "user");
    expect(reader.platform.map((entry) => entry.name)).not.toContain(tool);
    const { call, tables, rows, rpc, platform } = setup(
      [{ organization_id: "cinema", role: "editor" }],
      "editor",
    );
    expect(platform.find((entry) => entry.name === tool)).toMatchObject({
      level: "editor",
      readOnly: false,
    });
    const duration = crypto.randomUUID();
    const viewId = crypto.randomUUID();
    const calendarId = crypto.randomUUID();
    tables[0]!.columns = [
      ...columns,
      { id: duration, type: "duration", name: "Dauer" },
    ];
    tables[0]!.views = [
      {
        kind: "gantt",
        id: viewId,
        name: "Plan",
        startColumnId: visitDate,
        endColumnId: duration,
      },
      {
        kind: "calendar",
        id: calendarId,
        name: "Datum",
        dateColumnId: visitDate,
      },
    ];
    const period = {
      [visitDate]: "2026-03-31",
      [visitTime]: "19:30",
      [duration]: 3600,
    };
    const move = {
      ...target,
      rowId,
      viewId,
      expectedValues: period,
      values: { [visitTime]: "19:45", [duration]: 2700 },
    };
    rows[0]!.lock_user_id = undefined;
    rows[0]!.values = { ...rows[0]!.values, ...period };
    await expect(
      call(tool, {
        ...move,
        viewId: calendarId,
        expectedValues: {
          [visitDate]: period[visitDate],
          [visitTime]: period[visitTime],
        },
        values: { [visitDate]: "2026-04-04" },
      }),
    ).rejects.toThrow("DATABASE_INVALID_VIEW");
    await expect(
      call(tool, { ...move, values: { [rating]: 2 } }),
    ).rejects.toThrow("DATABASE_INVALID_VIEW");
    await expect(
      call("platform_database_kanban_move", { ...move, beforeRowId: null }),
    ).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
    expect(await call(tool, move)).toEqual({
      appUrl: tableUrl + "&view=" + viewId,
      id: rowId,
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith(
      "change_reviewed_database_row",
      expect.objectContaining({
        p_row_id: rowId,
        p_expected_values: rows[0]!.values,
        p_values: move.values,
        p_workspace_admin: false,
      }),
    );
    expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(databaseId);
  });
  it("limits Kanban column reordering to the board's workspace administrators", async () => {
    const tool = "platform_database_kanban_columns";
    const viewId = crypto.randomUUID();
    const groupColumnId = crypto.randomUUID();
    const first = crypto.randomUUID();
    const last = crypto.randomUUID();
    const input = {
      ...target,
      viewId,
      groupColumnId,
      expectedOrder: [first, last, null],
      order: [last, null, first],
    };
    expect(
      setup("admin", "editor").platform.map((item) => item.name),
    ).not.toContain(tool);
    const foreign = setup([
      { organization_id: "cinema", role: "editor" },
      { organization_id: "foreign", role: "workspace-admin" },
    ]);
    await expect(foreign.call(tool, input)).rejects.toThrow("NOT_AUTHORIZED");
    expect(foreign.rpc).not.toHaveBeenCalled();
    const admin = setup(
      [{ organization_id: "cinema", role: "workspace-admin" }],
      "workspace",
    );
    await expect(
      admin.call(tool, { ...input, order: [first, null] }),
    ).rejects.toThrow();
    expect(admin.rpc).not.toHaveBeenCalled();
    expect(await admin.call(tool, input)).toEqual({
      appUrl: tableUrl + "&view=" + viewId,
      id: viewId,
    });
    expect(admin.rpc).toHaveBeenCalledExactlyOnceWith(
      "set_database_kanban_columns",
      {
        p_database_id: databaseId,
        p_table_id: tableId,
        p_view_id: viewId,
        p_group_column_id: groupColumnId,
        p_expected_order: input.expectedOrder,
        p_order: input.order,
      },
    );
    expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(databaseId);
  });
  it("discovers linked Kanban lanes from the target table and moves by row UUID", async () => {
    const { call, tables, rows, rpc, liveCell } = setup("admin", "workspace");
    const groupColumnId = crypto.randomUUID();
    const group = {
      id: groupColumnId,
      name: "Kino",
      type: "link",
      targetTableId: other,
    };
    tables[0]!.columns = [...columns, group];
    const view = { kind: "kanban", name: "Kinoprogramm", groupColumnId };
    await call("platform_database_view_save", { ...target, view });
    const saved = rpc.mock.calls[0]![1].p_views[0];
    tables[0]!.views = [saved];
    const data = await call("platform_database_read", { databaseId });
    expect(data).toMatchObject({
      tables: [
        { columns: expect.arrayContaining([group]), views: [saved] },
        { id: other },
      ],
    });
    const lane = rows[1]!.id;
    expect(
      await call("platform_database_rows", { databaseId, tableId: other }),
    ).toMatchObject({
      rows: expect.arrayContaining([expect.objectContaining({ rowId: lane })]),
    });
    rows[0]!.lock_user_id = undefined;
    const move = {
      ...target,
      viewId: saved.id,
      rowId,
      beforeRowId: null,
      expectedValues: { [groupColumnId]: null },
      values: { [groupColumnId]: lane },
    };
    liveCell.mockResolvedValueOnce({ data: null });
    await expect(call("platform_database_kanban_move", move)).rejects.toThrow(
      "DATABASE_CHANGED",
    );
    expect(rpc).toHaveBeenCalledTimes(1);
    liveCell.mockResolvedValueOnce({ data: { id: lane } });
    await call("platform_database_kanban_move", move);
    expect(rpc).toHaveBeenLastCalledWith(
      "move_database_kanban_card",
      expect.objectContaining({ p_values: move.values, p_view_id: saved.id }),
    );
  });
  it("saves and reads Gantt dependencies only through links targeting the source table", async () => {
    const { call, tables, rpc } = setup("admin", "workspace");
    const duration = {
      id: crypto.randomUUID(),
      name: "Dauer",
      type: "duration",
    };
    const link = {
      id: crypto.randomUUID(),
      name: "Vorgänger",
      type: "link",
      targetTableId: other,
    };
    const table = tables[0]!;
    table.columns = [...columns, duration, link];
    const view = {
      kind: "gantt",
      name: "Spielplan",
      startColumnId: visitDate,
      endColumnId: duration.id,
      predecessorColumnId: link.id,
    };
    await expect(
      call("platform_database_view_save", { ...target, view }),
    ).rejects.toThrow("DATABASE_INVALID_VIEW");
    expect(rpc).not.toHaveBeenCalled();
    link.targetTableId = tableId;
    await call("platform_database_view_save", { ...target, view });
    table.views = rpc.mock.calls[0]![1].p_views;
    expect(await call("platform_database_read", { databaseId })).toMatchObject({
      tables: [{ views: [view] }, { id: other }],
    });
  });
  it("limits shared view management to workspace administrators and returns direct links", async () => {
    const { call, tables, rpc } = setup("admin", "workspace");
    const view = {
      kind: "calendar",
      name: "Kinobesuche",
      dateColumnId: visitDate,
      titleColumnId: title,
    };
    const response = await call("platform_database_view_save", {
      ...target,
      view,
    });
    const saved = rpc.mock.calls[0]![1].p_views[0];
    const appUrl = tableUrl + "&view=" + saved.id;
    expect(response).toEqual({ id: saved.id, appUrl });
    tables[0]!.views = [saved];
    const database = (await call("platform_database_read", { databaseId })) as {
      tables: { views: unknown[] }[];
    };
    const expectedView = database.tables[0]!.views[0];
    expect(expectedView).toEqual({ ...view, id: saved.id, appUrl });
    await call("platform_database_view_delete", { ...target, expectedView });
    expect(rpc).toHaveBeenLastCalledWith(
      "set_database_views",
      expect.objectContaining({ p_expected_views: [saved], p_views: [] }),
    );
    expect(notifyDatabaseChange).toHaveBeenCalledTimes(2);
    expect(
      setup("admin", "editor").platform.some((item) =>
        item.name.startsWith("platform_database_view_"),
      ),
    ).toBe(false);
    const foreign = setup([
      { organization_id: "cinema", role: "editor" },
      { organization_id: "foreign", role: "workspace-admin" },
    ]);
    await expect(
      foreign.call("platform_database_view_save", { ...target, view }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    expect(foreign.rpc).not.toHaveBeenCalled();
  });

  it("separates schema discovery, paginated contents and workspace authorization", async () => {
    const { call, platform } = setup("admin", "user");
    expect(platform.map((t) => t.name)).not.toContain(
      "platform_database_row_add",
    );
    expect(await call("platform_databases_list")).toMatchObject([
      { id: databaseId, appUrl: databaseUrl },
    ]);
    expect(await call("platform_database_read", { databaseId })).toMatchObject({
      appUrl: databaseUrl,
      tables: [
        { id: tableId, appUrl: tableUrl, rows: [], ownRowsOnly: true },
        {
          id: other,
          appUrl: `${databaseUrl}?table=${other}`,
          rows: [],
          ownRowsOnly: false,
        },
      ],
    });
    expect(
      await call("platform_database_rows", { ...target, offset: 1 }),
    ).toMatchObject({
      appUrl: tableUrl,
      rows: [{ values: { [title]: "Metropolis" } }],
    });
    const page = await call("platform_database_rows", {
      ...target,
      rowId,
      rowViewer: { claims: "admin", userId: "forged" },
    });
    expect(page).not.toHaveProperty("rowAccess");
    expect(page).toMatchObject({
      rows: [{ rowId, values: { [title]: "M", [rating]: 4.5 }, locked: true }],
    });
    expect(JSON.stringify(page)).not.toMatch(
      /private-owner|private name|ownerName|isMine/,
    );
    await expect(
      call("platform_database_rows", {
        ...target,
        tableId: crypto.randomUUID(),
      }),
    ).rejects.toThrow("TABLE_UNAVAILABLE");
    const editor = setup([
      { organization_id: "other", role: "editor" },
      { organization_id: "cinema", role: "user" },
    ]);
    expect(editor.platform.map((t) => t.name)).not.toContain(
      "platform_database_delete",
    );
    await expect(
      editor.call("platform_database_row_delete", { ...target, rowId }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    expect(editor.rpc).not.toHaveBeenCalled();
  });
  it("distinguishes table links from view preference keys in model instructions", () => {
    const { platform } = setup("admin", "user");
    const description = (name: string) =>
      platform.find((tool) => tool.name === name)?.description;
    for (const action of ["get", "update"]) {
      const hint = description(`platform_view_preferences_${action}`);
      expect(hint).toContain("/app/databases/{databaseId}/{tableId}");
      expect(hint).toContain("Never use this key as a URL");
    }
    expect(description("platform_database_read")).toContain("appUrl unchanged");
  });
  it("passes the real activity to platform tools in a native chat, ignoring forged tool arguments", async () => {
    const { session, rpc } = setup();
    await using chat = session([], true);
    const tools = await chat.tools();
    await tools.platform_database_row_delete!.execute!(
      {
        ...target,
        rowId,
        activityId: crypto.randomUUID(),
        agentId: "forged",
      },
      { messages: [], toolCallId: "row-delete" },
    );
    expect(rpc).toHaveBeenLastCalledWith(
      "change_database_row",
      expect.objectContaining({
        p_operation: "delete",
        p_activity_id: activityId,
        p_agent_id: "agent",
      }),
    );
  });
  it("writes with authenticated business operations and ignores supplied grid lock tokens", async () => {
    const { call, rpc } = setup("admin", "editor");
    const values = { [title]: "M" };
    for (const action of ["add", "update", "delete"]) {
      const result = await call("platform_database_row_" + action, {
        ...target,
        rowId,
        values,
        lockToken: other,
        activityId,
        agentId: "forged",
      });
      expect(result).toMatchObject({
        id: expect.any(String),
        appUrl: tableUrl,
      });
      expect(rpc).toHaveBeenLastCalledWith(
        "change_database_row",
        expect.objectContaining({
          p_operation: action,
          p_token: undefined,
          p_user_id: "viewer",
          p_activity_id: undefined,
          p_agent_id: undefined,
          p_database_id: databaseId,
          p_table_id: tableId,
        }),
      );
    }
    await expect(
      call("platform_database_row_add", { ...target, values: { Title: "No" } }),
    ).rejects.toThrow();
    expect(notifyDatabaseChange.mock.calls).toEqual([
      [databaseId],
      [databaseId],
      [databaseId],
    ]);
  });
  it("exposes authorized database and table configuration", async () => {
    const { call, rpc, privileged } = setup("admin", "workspace");
    expect(
      await call("platform_database_save", {
        workspaceId: "cinema",
        name: "Filme",
        description: "",
      }),
    ).toEqual({ id: databaseId, appUrl: databaseUrl });
    privileged.mockReturnValueOnce(query({ data: { id: tableId } }));
    expect(
      await call("platform_database_table_add", { databaseId, name: "Films" }),
    ).toEqual({ id: tableId, appUrl: tableUrl });
    await call("platform_database_column_save", {
      ...target,
      column: { type: "date", name: "Datum" },
    });
    await call("platform_database_column_delete", {
      ...target,
      columnId: title,
      expectedColumn: columns[0],
    });
    await call("platform_database_delete", { databaseId });
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(privileged).toHaveBeenCalledTimes(3);
    expect(notifyDatabaseChange.mock.calls).toEqual(
      Array(5).fill([databaseId]),
    );
  });
  it("limits the table access setting to workspace admins with sufficient consent", async () => {
    const name = "platform_database_table_row_access";
    for (const { platform } of [
      setup("admin", "editor"),
      setup([{ organization_id: "cinema", role: "editor" }]),
    ])
      expect(platform.map((t) => t.name)).not.toContain(name);
    const foreign = setup([
      { organization_id: "elsewhere", role: "workspace-admin" },
      { organization_id: "cinema", role: "editor" },
    ]);
    await expect(
      foreign.call(name, { ...target, ownRowsOnly: false }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    expect(foreign.privileged).not.toHaveBeenCalled();
    const { call, platform, privileged } = setup(
      [{ organization_id: "cinema", role: "workspace-admin" }],
      "workspace",
    );
    expect(platform.find((t) => t.name === name)).toMatchObject({
      level: "workspace",
      readOnly: false,
    });
    await expect(call(name, target)).rejects.toThrow();
    const q = query({ data: { id: tableId } });
    privileged.mockReturnValue(q);
    await call("platform_database_table_add", {
      databaseId,
      name: "Times",
      editorsReadOnly: true,
      ownRowsOnly: true,
    });
    expect(q.insert).toHaveBeenCalledWith({
      database_id: databaseId,
      editors_read_only: true,
      name: "Times",
      own_rows_only: true,
    });
    expect(await call(name, { ...target, ownRowsOnly: false })).toEqual({
      id: tableId,
      appUrl: tableUrl,
    });
    expect(q.update).toHaveBeenCalledExactlyOnceWith({ own_rows_only: false });
    expect(q.eq.mock.calls).toEqual([
      ["database_id", databaseId],
      ["id", tableId],
    ]);
    await call(name, { ...target, editorsReadOnly: false });
    expect(q.update).toHaveBeenLastCalledWith({ editors_read_only: false });
    await call(name, { ...target, editorsReadOnly: true, ownRowsOnly: false });
    expect(q.update).toHaveBeenLastCalledWith({
      editors_read_only: true,
      own_rows_only: false,
    });
  });
  it("uses the same complete policy for platform administration and connected table discovery", async () => {
    const { call, privileged, session, supabase } = setup();
    const rowAccess = {
      userRead: {
        mode: "filter",
        filters: [{ columnId: "$owner", operator: "isCurrentUser" }],
      },
      editorRead: { mode: "all" },
      editorWrite: {
        mode: "filter",
        filters: [{ columnId: title, operator: "isCurrentUser" }],
      },
    };
    const queryTable = query({ data: { id: tableId } });
    privileged.mockReturnValue(queryTable);
    await call("platform_database_table_row_access", { ...target, rowAccess });
    expect(queryTable.update).toHaveBeenCalledWith({ row_access: rowAccess });
    expect(notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(databaseId);
    await expect(
      call("platform_database_table_row_access", {
        ...target,
        rowAccess,
        ownRowsOnly: false,
      }),
    ).rejects.toThrow();
    await expect(
      call("platform_database_rows", {
        ...target,
        filters: rowAccess.userRead.filters,
      }),
    ).rejects.toThrow();
    const original = supabase.from.getMockImplementation()!;
    supabase.from.mockImplementation((table) =>
      table === "visible_database_tables"
        ? query({
            data: [
              { id: tableId, name: "Filme", columns, row_access: rowAccess },
            ],
          })
        : original(table),
    );
    expect(await call("platform_database_read", { databaseId })).toMatchObject({
      tables: [{ rowAccess }],
    });
    await using chat = session([mount]);
    expect(await execute(await chat.tools(), "list")).toMatchObject([
      { tables: [{ rowAccess }] },
    ]);
  });
  it("only exposes the visible access modes to non-admin clients and mounted agents", async () => {
    const { call, session, supabase } = setup(
      [{ organization_id: "cinema", role: "editor" }],
      "editor",
    );
    const accessModes = {
      userRead: "own",
      editorRead: "filter",
      editorWrite: "none",
      showOwner: true,
    };
    const original = supabase.from.getMockImplementation()!;
    supabase.from.mockImplementation((table) =>
      table === "visible_database_tables"
        ? query({
            data: [
              {
                id: tableId,
                name: "Filme",
                columns,
                row_access: null,
                access_modes: accessModes,
                editors_read_only: true,
              },
            ],
          })
        : original(table),
    );
    await using chat = session([mount]);
    const mounted = await execute(await chat.tools(), "list");
    const platform = await call("platform_database_read", { databaseId });
    expect(platform).toMatchObject({ tables: [{ accessModes }] });
    expect(mounted).toMatchObject([
      { tables: [{ accessModes, permission: "read-only" }] },
    ]);
    expect(JSON.stringify([platform, mounted])).not.toContain("rowAccess");
  });
  it("honors table write protection on MCP operations, independently of visibility", async () => {
    const { call, rpc, upload } = setup(
      [{ organization_id: "cinema", role: "editor" }],
      "editor",
      true,
    );
    expect(await call("platform_database_read", { databaseId })).toMatchObject({
      tables: [
        { id: tableId, editorsReadOnly: true, ownRowsOnly: true },
        { id: other, editorsReadOnly: false, ownRowsOnly: false },
      ],
    });
    expect(await call("platform_database_rows", target)).toMatchObject({
      rows: expect.any(Array),
    });
    for (const action of ["add", "update", "delete"]) {
      await expect(
        call("platform_database_row_" + action, {
          ...target,
          rowId,
          values: { [title]: "M" },
        }),
      ).rejects.toThrow("NOT_AUTHORIZED");
    }
    await expect(
      call("platform_database_attachment_upload", {
        ...target,
        columnId: poster,
        mimeType: "image/jpeg",
        fileName: "photo.jpg",
        base64: "/9j/",
      }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    expect(rpc).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
    const admin = setup(
      [{ organization_id: "cinema", role: "workspace-admin" }],
      "workspace",
      true,
    );
    await admin.call("platform_database_row_delete", { ...target, rowId });
    expect(admin.rpc).toHaveBeenCalledTimes(1);
  });
  it("requires the unmodified column definition for MCP updates and deletion", async () => {
    const { call, rpc } = setup("admin", "workspace");
    const column = { ...columns[0], description: "New description" };
    const expectedColumn = { ...columns[0], name: "Old name" };
    for (const before of [undefined, expectedColumn]) {
      await expect(
        call("platform_database_column_save", {
          ...target,
          column,
          expectedColumn: before,
        }),
      ).rejects.toThrow(before ? "DATABASE_CHANGED" : "expectedColumn");
      await expect(
        call("platform_database_column_delete", {
          ...target,
          columnId: title,
          expectedColumn: before,
        }),
      ).rejects.toThrow(before ? "DATABASE_CHANGED" : "expectedColumn");
    }
    expect(rpc).not.toHaveBeenCalled();
  });
  it("persists an explicit opt-out of thousands separators for a numeric column", async () => {
    const { call, rpc } = setup("admin", "workspace");
    const column = { type: "number", name: "Jahr", useGrouping: false };
    await call("platform_database_column_save", { ...target, column });
    expect(rpc.mock.lastCall?.[1].p_columns.at(-1)).toMatchObject(column);
  });
  it("supports new and existing time columns through the shared schema operation", async () => {
    const { call, rpc } = setup("admin", "workspace");
    const date = { type: "date", name: "Ende" };
    await call("platform_database_column_save", {
      ...target,
      column: date,
      newTimeColumnName: "Endzeit",
    });
    expect(rpc).toHaveBeenCalledTimes(1);
    const [created, time] = rpc.mock.lastCall![1].p_columns.slice(-2);
    expect(created).toMatchObject({ ...date, timeColumnId: time.id });
    expect(time).toMatchObject({ type: "time", name: "Endzeit" });

    const renamed = { ...date, id: visitDate, timeColumnId: visitTime };
    await call("platform_database_column_save", {
      ...target,
      column: renamed,
      expectedColumn: columns.find((column) => column.id === visitDate),
    });
    expect(rpc.mock.lastCall![1].p_columns).toContainEqual(renamed);
    await expect(
      call("platform_database_column_save", {
        ...target,
        column: { ...date, timeColumnId: visitTime },
      }),
    ).rejects.toThrow("DATABASE_INVALID_COLUMN");
    expect(rpc).toHaveBeenCalledTimes(2);
  });
  it("uses the editor defaults only for newly created currency columns", async () => {
    const { call, rpc } = setup("admin", "workspace");
    for (const [settings, expected] of [
      [{}, { currency: "EUR", fixedDecimals: 2 }],
      [
        { currency: "JPY", fixedDecimals: 0 },
        { currency: "JPY", fixedDecimals: 0 },
      ],
    ]) {
      await call("platform_database_column_save", {
        ...target,
        column: { type: "currency", name: "Preis", ...settings },
      });
      expect(rpc.mock.lastCall?.[1].p_columns.at(-1)).toMatchObject(expected);
    }
    await call("platform_database_column_save", {
      ...target,
      column: { id: poster, type: "currency", name: "Preis", currency: "EUR" },
      expectedColumn: columns.find((column) => column.id === poster),
    });
    expect(rpc.mock.lastCall?.[1].p_columns.at(-1)).not.toHaveProperty(
      "fixedDecimals",
    );
  });
  it("uploads bounded attachments", async () => {
    const { call, upload } = setup("admin", "editor");
    const input = {
      ...target,
      columnId: poster,
      mimeType: "image/jpeg",
      fileName: "test.jpg",
      base64: "/9j/",
    };
    const attachment: any = await call(
      "platform_database_attachment_upload",
      input,
    );
    expect(attachment).toMatchObject({
      type: "image/jpeg",
      name: "test.jpg",
      size: 3,
    });
    expect(upload).toHaveBeenCalledTimes(1);
    await expect(
      call("platform_database_attachment_upload", {
        ...input,
        base64: Buffer.alloc(1024 * 1024 + 1).toString("base64"),
      }),
    ).rejects.toThrow("FILE_TOO_LARGE");
    expect(upload).toHaveBeenCalledTimes(1);
  });

  describe("private attachment downloads", () => {
    const metadata = {
      name: "test.jpg",
      path: [databaseId, tableId, poster, crypto.randomUUID()].join("/"),
      type: "image/jpeg",
      size: 49_153,
    };
    function reader() {
      const state = setup("admin", "user");
      state.liveCell.mockResolvedValue({
        data: {
          id: rowId,
          values: { [poster]: [metadata] },
          database_tables: { database_id: databaseId, columns },
        },
      });
      const record = query({ data: { metadata } });
      state.privileged.mockReturnValue(record);
      const read = (offset?: number) =>
        state.call("platform_database_attachment_download", {
          ...target,
          path: metadata.path,
          offset,
        });
      return { ...state, read, record };
    }

    it("fetches only the requested range and rechecks the live cell before issuing each URL", async () => {
      const { read, liveCell, record, createSignedUrl, download } = reader();
      const first = "a".repeat(49_152);
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          new Response(first, {
            status: 206,
            headers: { "content-range": "bytes 0-49151/49153" },
          }),
        )
        .mockResolvedValueOnce(
          new Response("x", {
            status: 206,
            headers: { "content-range": "bytes 49152-49152/49153" },
          }),
        );
      expect(await read()).toEqual({
        size: metadata.size,
        mimeType: metadata.type,
        nextOffset: 49_152,
        base64: Buffer.from(first).toString("base64"),
      });
      expect(await read(49_152)).toEqual({
        size: metadata.size,
        mimeType: metadata.type,
        nextOffset: undefined,
        base64: "eA==",
      });
      expect(
        vi.mocked(fetch).mock.calls.map(([, options]) => options?.headers),
      ).toEqual([{ Range: "bytes=0-49151" }, { Range: "bytes=49152-49152" }]);
      expect(record.eq).toHaveBeenCalledWith("path", metadata.path);
      expect(record.eq).toHaveBeenCalledWith("row_id", rowId);
      expect(record.eq).toHaveBeenCalledWith("history_table_id", tableId);
      liveCell.mockResolvedValueOnce({ data: null });
      await expect(read(49_152)).rejects.toThrow(
        "DATABASE_ATTACHMENT_DOWNLOAD_FAILED",
      );
      expect(liveCell).toHaveBeenCalledTimes(3);
      expect(createSignedUrl).toHaveBeenCalledTimes(2);
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(download).not.toHaveBeenCalled();
    });

    it.each([
      [200, "bytes 49152-49152/49153", "x"],
      [416, "bytes */49153", ""],
      [206, "bytes 0-0/49153", "x"],
      [206, "bytes 49152-49152/49154", "x"],
      [206, "bytes 49152-49152/49153", ""],
      [206, "bytes 49152-49152/49153", "xx"],
    ] as const)(
      "rejects an invalid Storage response %s %s %s",
      async (status, range, body) => {
        const { read } = reader();
        vi.mocked(fetch).mockResolvedValueOnce(
          new Response(body, {
            status,
            headers: { "content-range": range },
          }),
        );
        await expect(read(49_152)).rejects.toThrow(
          "DATABASE_ATTACHMENT_DOWNLOAD_FAILED",
        );
      },
    );

    it("rejects stale metadata and offsets outside the saved file before signing", async () => {
      const { read, record, createSignedUrl } = reader();
      await expect(read(metadata.size)).rejects.toThrow(
        "DATABASE_ATTACHMENT_INVALID",
      );
      record.maybeSingle.mockResolvedValueOnce({ data: null });
      await expect(read()).rejects.toThrow(
        "DATABASE_ATTACHMENT_DOWNLOAD_FAILED",
      );
      record.maybeSingle.mockResolvedValueOnce({
        data: { metadata: { ...metadata, name: "different.jpg" } },
      });
      await expect(read()).rejects.toThrow(
        "DATABASE_ATTACHMENT_DOWNLOAD_FAILED",
      );
      expect(createSignedUrl).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    });

    it("keeps private Storage errors and URLs out of tool results", async () => {
      const { read, createSignedUrl } = reader();
      createSignedUrl.mockResolvedValueOnce({
        error: new Error("private Storage error"),
      });
      await expect(read()).rejects.toThrow(
        /^DATABASE_ATTACHMENT_DOWNLOAD_FAILED$/,
      );
      await expect(read()).rejects.toThrow(
        /^DATABASE_ATTACHMENT_DOWNLOAD_FAILED$/,
      );
    });
  });
});
