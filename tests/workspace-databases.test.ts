import { describe, expect, it, vi } from "vitest";
import { database, query } from "./helpers/supabase";
import { addRow } from "../packages/database/src/database/addRow";
import { addTable } from "../packages/database/src/database/addTable";
import { setTableRowAccess } from "../packages/database/src/database/setTableRowAccess";
import { saveColumn } from "../packages/database/src/database/saveColumn";
import { deleteColumn } from "../packages/database/src/database/deleteColumn";
import { saveDatabase } from "../packages/database/src/database/saveDatabase";
import { deleteDatabase } from "../packages/database/src/database/deleteDatabase";
import { getDatabase } from "../packages/database/src/database/getDatabase";
import { getDatabaseVisibleRevision } from "../packages/database/src/database/getDatabaseVisibleRevision";
import { getDatabaseCatalog } from "../packages/database/src/database/getDatabaseCatalog";
import { getDatabases } from "../packages/database/src/database/getDatabases";
import { deleteRow } from "../packages/database/src/database/deleteRow";
import { lockRow } from "../packages/database/src/database/lockRow";
import { releaseRow } from "../packages/database/src/database/releaseRow";
import { updateRow } from "../packages/database/src/database/updateRow";
import { uploadDatabaseAttachment } from "../packages/database/src/database/uploadDatabaseAttachment";
import { downloadDatabaseAttachment } from "../packages/database/src/database/downloadDatabaseAttachment";
import { cleanupDatabaseAttachments } from "../packages/database/src/database/cleanupDatabaseAttachments";
import { getRealtimeDocumentPermission } from "../packages/database/src/realtime/getRealtimeDocumentPermission";
import type {
  CellValue,
  DatabaseColumn,
  DatabaseOptions,
} from "../packages/database/src/database/_types";

const databaseId = crypto.randomUUID();
const tableId = "eca00000-0000-4000-8000-000000000022";
const rowId = "eca00000-0000-4000-8000-000000000023";
const columnId = crypto.randomUUID();
const userId = crypto.randomUUID();
const lockToken = crypto.randomUUID();
const target = { databaseId, tableId };
const row = { ...target, rowId };
const workspaceId = "workspace";
const revision = crypto.randomUUID();
const title: DatabaseColumn = { id: columnId, name: "Title", type: "text" };
const summary = {
  id: databaseId,
  organization_id: workspaceId,
  name: "Database",
  description: "",
  color: null,
  icon: null,
  revision,
};
const input = { name: "Database", description: "", workspaceId };
const bad = { message: "internal sensitive detail" };

function setup(
  columns: DatabaseColumn[] = [title],
  values: Record<string, CellValue> = {},
) {
  const table = {
    id: tableId,
    name: "Film",
    columns,
    own_rows_only: false,
    editors_read_only: false,
  };
  const db = database({
    workspace_databases: {
      data: [{ ...summary, database_tables: [{ id: tableId, name: "Film" }] }],
    },
    visible_workspace_databases: { data: summary },
    visible_database_tables: { data: [table] },
    visible_database_rows: {
      data: [
        {
          id: rowId,
          values,
          lock_user_id: userId,
          lock_name: "Ada",
          lock_avatar_url: "avatars/Ada",
          lock_expires_at: new Date(Date.now() + 30000).toISOString(),
        },
      ],
    },
  });
  const tables = db.builders;
  tables.visible_workspace_databases.maybeSingle.mockReturnValue(
    query({ data: summary }),
  );
  tables.visible_database_tables.maybeSingle.mockReturnValue(
    query({ data: table }),
  );
  tables.visible_database_rows.contains = vi.fn(
    () => tables.visible_database_rows,
  );
  tables.visible_database_rows.maybeSingle.mockReturnValue(
    query({ data: { id: rowId, owner_id: userId, database_tables: table } }),
  );
  const admin = database({
    workspace_databases: { data: { id: databaseId } },
    database_tables: { data: { id: tableId } },
    database_attachments: { data: { path: "own staged file" } },
  });
  const rpc = vi
    .fn()
    .mockResolvedValue({ data: { lockToken, values }, error: null });
  const upload = vi.fn().mockResolvedValue({ error: null });
  const download = vi
    .fn()
    .mockResolvedValue({ data: new Blob(["contents"]), error: null });
  const storage = { from: vi.fn(() => ({ upload, download })) };
  const options = {
    supabase: db.supabase,
    supabaseServiceRole: { ...admin.supabase, rpc, storage },
    claims: [{ organization_id: workspaceId, role: "workspace-admin" }],
    userId,
  } as unknown as DatabaseOptions;
  return { tables, admin: admin.builders, rpc, options, upload, download };
}

describe("workspace database access", () => {
  it("treats an empty scope as no access and never loads row data for discovery", async () => {
    const { options, tables } = setup();
    expect(await getDatabases(options, [])).toEqual([]);
    expect(await getDatabaseCatalog(options, [])).toEqual([]);
    expect(options.supabase.from).not.toHaveBeenCalled();
    const [item] = await getDatabases(options);
    expect(item).toMatchObject({ ...input, id: databaseId });
    expect(item).not.toHaveProperty("revision");
    expect(await getDatabaseCatalog(options, [databaseId])).toEqual([
      { ...item, tables: [{ id: tableId, name: "Film" }] },
    ]);
    expect(await getDatabase(databaseId, options, { tableIds: [] })).toEqual({
      ...item,
      tables: [],
    });
    const schema = await getDatabase(databaseId, options, {
      schemaOnly: true,
      tableIds: [tableId],
    });
    expect(schema.tables[0]).toMatchObject({ columns: [title], rows: [] });
    expect(tables.visible_database_tables.in).toHaveBeenCalledWith("id", [
      tableId,
    ]);
    expect(tables.visible_database_rows.select).not.toHaveBeenCalled();
    await expect(
      getDatabase(
        databaseId,
        database({ workspace_databases: { data: [] } }) as never,
      ),
    ).rejects.toThrow("NOT_AUTHORIZED");
  });
  it("loads only the active grid and direct link targets while keeping all tab definitions", async () => {
    const linked = crypto.randomUUID();
    const other = crypto.randomUUID();
    const extra = crypto.randomUUID();
    const { tables, options } = setup([title], {
      [columnId]: "Drama",
      [extra]: "unrelated notes",
    });
    const definitions = [
      { id: other, name: "Other", columns: [] },
      {
        id: tableId,
        name: "Film",
        columns: [{ ...title, type: "link", targetTableId: linked }],
      },
      {
        id: linked,
        name: "Genre",
        columns: [
          title,
          { ...title, id: extra, name: "Notes" },
          {
            ...title,
            id: crypto.randomUUID(),
            type: "link",
            targetTableId: other,
          },
        ],
      },
    ];
    tables.visible_database_tables.throwOnError.mockResolvedValue({
      data: definitions,
    });
    const result = await getDatabase(databaseId, options, {
      view: { tableId },
    });
    expect(result.tables.map((t) => t.rows.length)).toEqual([0, 1, 1]);
    expect(result.tables[2]!.rows).toStrictEqual([
      { id: rowId, values: { [columnId]: "Drama" } },
    ]);
    expect(tables.visible_database_rows.eq.mock.calls).toEqual([
      ["table_id", tableId],
      ["table_id", linked],
    ]);
    const fallback = await getDatabase(databaseId, options, {
      view: { tableId: "missing" },
    });
    expect(fallback.tables.map((t) => t.rows.length)).toEqual([1, 0, 0]);
  });
  it("maps restricted access without reconstructing the private rule", async () => {
    const { tables, options } = setup();
    const modes = {
      userRead: "own",
      editorRead: "all",
      editorWrite: "filter",
      showOwner: true,
    };
    tables.visible_database_tables.throwOnError.mockResolvedValue({
      data: [
        {
          id: tableId,
          name: "Film",
          columns: [title],
          row_access: null,
          access_modes: modes,
        },
      ],
    });
    tables.visible_database_rows.range.mockReturnValueOnce(
      query({
        data: [{ id: rowId, values: {}, can_write: false }],
      }),
    );
    const [table] = (await getDatabase(databaseId, options)).tables;
    expect(table).toMatchObject({
      accessModes: modes,
      rows: [{ canWrite: false }],
    });
    expect(table!.rowAccess).toBeUndefined();
  });
  it("uses only the caller's revision and rejects failed or missing access checks", async () => {
    const { supabase } = database();
    const reader = { supabase } as unknown as DatabaseOptions;
    supabase.rpc
      .mockReturnValueOnce(query({ data: "access.rows" }))
      .mockReturnValueOnce(query({ data: null }))
      .mockReturnValueOnce(query({ error: bad }));
    await expect(
      getDatabaseVisibleRevision(databaseId, reader, tableId),
    ).resolves.toBe("access.rows");
    expect(supabase.rpc).toHaveBeenCalledWith("database_visible_revision", {
      p_database_id: databaseId,
      p_table_id: tableId,
    });
    await expect(
      getDatabaseVisibleRevision(databaseId, reader),
    ).rejects.toThrow("NOT_AUTHORIZED");
    await expect(
      getDatabaseVisibleRevision(databaseId, reader),
    ).rejects.toThrow("NOT_AUTHORIZED");
    expect(supabase.from).not.toHaveBeenCalled();
  });
  it("pages past the read limit and never requests lock tokens", async () => {
    const { options, tables } = setup();
    tables.visible_database_rows.range.mockReturnValueOnce(
      query({
        data: Array.from({ length: 500 }, () => ({
          id: crypto.randomUUID(),
          values: {},
        })),
      }),
    );
    const [table] = (await getDatabase(databaseId, options)).tables;
    expect(table!.rows).toHaveLength(501);
    expect(table!.rows[500]?.lock).toMatchObject({
      userId,
      name: "Ada",
      avatarUrl: "avatars/Ada",
    });
    expect(tables.visible_database_rows.range.mock.calls).toEqual([
      [0, 499],
      [500, 999],
    ]);
    expect(tables.visible_database_rows.select.mock.calls[0][0]).not.toMatch(
      /lock_token|owner_id|owner_name/,
    );
  });
  it("requests owner metadata only for restricted tables and leaves legacy rows unattributed", async () => {
    const { options, tables } = setup();
    tables.visible_database_tables.throwOnError.mockResolvedValue({
      data: [
        {
          id: tableId,
          name: "Times",
          columns: [title],
          own_rows_only: true,
          editors_read_only: true,
        },
      ],
    });
    tables.visible_database_rows.range.mockReturnValueOnce(
      query({
        data: [
          { id: rowId, values: {}, owner_id: userId, owner_name: "  Ada  " },
          {
            id: crypto.randomUUID(),
            values: {},
            owner_id: null,
            owner_name: null,
          },
          {
            id: crypto.randomUUID(),
            values: {},
            owner_id: userId,
            owner_name: null,
          },
        ],
      }),
    );
    const [table] = (await getDatabase(databaseId, options)).tables;
    expect(table!.ownRowsOnly).toBe(true);
    expect(table!.editorsReadOnly).toBe(true);
    expect(table).not.toHaveProperty("own_rows_only");
    expect(table).not.toHaveProperty("editors_read_only");
    expect(table!.rows[0]!.owner).toEqual({ userId, name: "Ada" });
    expect(table!.rows[1]!.owner).toBeUndefined();
    expect(table!.rows[2]!.owner).toEqual({ userId, name: "" });
    expect(tables.visible_database_rows.select.mock.calls[0][0]).toContain(
      "owner_id,owner_name",
    );
    expect(tables.visible_database_rows.select.mock.calls[0][0]).not.toContain(
      "lock_token",
    );
  });
  it("enforces workspace authority for table privacy, matching both database and table", async () => {
    const { options, admin } = setup();
    const change = { ...target, ownRowsOnly: true };
    for (const denied of [
      { ...options, level: "editor" as const },
      {
        ...options,
        claims: [
          { organization_id: "other", role: "workspace-admin" as const },
          { organization_id: workspaceId, role: "editor" as const },
        ],
      },
    ]) {
      await expect(setTableRowAccess(change, denied)).rejects.toThrow(
        "NOT_AUTHORIZED",
      );
      await expect(
        addTable({ databaseId, name: "Private", ownRowsOnly: true }, denied),
      ).rejects.toThrow("NOT_AUTHORIZED");
    }
    await expect(
      setTableRowAccess({ ...target, ownRowsOnly: "false" } as never, options),
    ).rejects.toThrow();
    await expect(setTableRowAccess(target, options)).rejects.toThrow();
    await expect(
      setTableRowAccess({ ...target, editorsReadOnly: 1 } as never, options),
    ).rejects.toThrow();
    expect(options.supabaseServiceRole.from).not.toHaveBeenCalled();
    await addTable({ databaseId, name: "Private", ownRowsOnly: true }, options);
    expect(admin.database_tables.insert).toHaveBeenCalledWith({
      database_id: databaseId,
      editors_read_only: false,
      name: "Private",
      own_rows_only: true,
    });
    expect(await setTableRowAccess(change, options)).toEqual({ id: tableId });
    expect(admin.database_tables.update).toHaveBeenCalledWith({
      own_rows_only: true,
    });
    expect(admin.database_tables.is).toHaveBeenCalledWith("row_access", null);
    expect(admin.database_tables.eq.mock.calls).toEqual([
      ["database_id", databaseId],
      ["id", tableId],
    ]);
    await setTableRowAccess(
      { ...change, ownRowsOnly: false },
      { ...options, claims: "admin" },
    );
    expect(admin.database_tables.update).toHaveBeenLastCalledWith({
      own_rows_only: false,
    });
    await setTableRowAccess({ ...target, editorsReadOnly: true }, options);
    expect(admin.database_tables.update).toHaveBeenLastCalledWith({
      editors_read_only: true,
    });
    await setTableRowAccess(
      { ...target, editorsReadOnly: false, ownRowsOnly: true },
      options,
    );
    expect(admin.database_tables.update).toHaveBeenLastCalledWith({
      editors_read_only: false,
      own_rows_only: true,
    });
    admin.database_tables.single.mockResolvedValueOnce({ error: bad });
    await expect(setTableRowAccess(change, options)).rejects.toThrow(
      "DATABASE_SAVE_FAILED",
    );
  });
  it("stores complete policies, validates references against the live schema and protects referenced columns", async () => {
    const { options, tables, admin, rpc } = setup();
    const rowAccess = {
      userRead: {
        mode: "filter" as const,
        filters: [{ columnId, operator: "isCurrentUser" as const }],
      },
      editorRead: { mode: "all" as const },
      editorWrite: { mode: "own" as const },
    };
    const create = { databaseId, name: "Private", rowAccess };
    const update = { ...target, rowAccess };
    await expect(addTable(create, options)).rejects.toThrow(
      "DATABASE_INVALID_ROW_ACCESS",
    );
    await expect(
      addTable({ ...create, ownRowsOnly: false }, options),
    ).rejects.toThrow();
    await expect(
      setTableRowAccess({ ...update, editorsReadOnly: true }, options),
    ).rejects.toThrow();
    expect(admin.database_tables.insert).not.toHaveBeenCalled();
    expect(admin.database_tables.update).not.toHaveBeenCalled();
    const initial = { ...rowAccess, userRead: { mode: "none" as const } };
    await addTable({ ...create, rowAccess: initial }, options);
    expect(admin.database_tables.insert).toHaveBeenCalledWith({
      database_id: databaseId,
      name: "Private",
      row_access: initial,
    });
    await setTableRowAccess(update, options);
    expect(admin.database_tables.update).toHaveBeenCalledWith({
      row_access: rowAccess,
    });
    expect(admin.database_tables.is).not.toHaveBeenCalled();
    const definition = {
      id: tableId,
      name: "Private",
      columns: [title],
      row_access: rowAccess,
      own_rows_only: false,
      editors_read_only: false,
    };
    tables.visible_database_tables.throwOnError.mockResolvedValue({
      data: [definition],
    });
    const table = (await getDatabase(databaseId, options)).tables[0]!;
    expect(table.rowAccess).toEqual(rowAccess);
    expect(tables.visible_database_rows.select.mock.calls[0][0]).toContain(
      "owner_id,owner_name",
    );
    tables.visible_database_tables.maybeSingle.mockResolvedValue({
      data: definition,
    });
    await expect(
      deleteColumn({ ...target, columnId, expectedColumn: title }, options),
    ).rejects.toThrow("DATABASE_INVALID_ROW_ACCESS");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("fences both resource membership and consent before using service credentials", async () => {
    const { options, tables, rpc } = setup();
    for (const denied of [
      {
        ...options,
        claims: [
          { organization_id: "different", role: "workspace-admin" as const },
        ],
      },
      { ...options, level: "user" as const },
    ]) {
      await expect(addRow({ ...target, values: {} }, denied)).rejects.toThrow(
        "NOT_AUTHORIZED",
      );
    }
    await expect(
      addTable({ databaseId, name: "New" }, { ...options, level: "editor" }),
    ).rejects.toThrow("NOT_AUTHORIZED");
    await expect(
      saveDatabase({ ...input, workspaceId: "different" }, options),
    ).rejects.toThrow("NOT_AUTHORIZED");
    await expect(
      saveDatabase(
        { ...input, id: databaseId, workspaceId: "different" },
        { ...options, claims: "admin" },
      ),
    ).rejects.toThrow("DATABASE_WORKSPACE_IMMUTABLE");
    tables.visible_workspace_databases.maybeSingle.mockResolvedValue({
      data: null,
    });
    await expect(deleteDatabase({ databaseId }, options)).rejects.toThrow(
      "NOT_AUTHORIZED",
    );
    expect(rpc).not.toHaveBeenCalled();
    expect(options.supabaseServiceRole.from).not.toHaveBeenCalled();
  });
  it("creates and edits only within the authorized workspace, returning IDs", async () => {
    const { admin, options } = setup();
    expect(await saveDatabase(input, options)).toEqual({ id: databaseId });
    expect(admin.workspace_databases.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        organization_id: workspaceId,
        name: input.name,
        icon: null,
      }),
    );
    await saveDatabase(
      {
        ...input,
        id: databaseId,
        color: { type: "color-oklch-hue", oklchHue: 35 },
        icon: { type: "icon-lucide", iconName: "database" },
      },
      options,
    );
    expect(admin.workspace_databases.eq).toHaveBeenCalledWith(
      "organization_id",
      workspaceId,
    );
    expect(await addTable({ databaseId, name: " Movies " }, options)).toEqual({
      id: tableId,
    });
    expect(admin.database_tables.insert).toHaveBeenCalledWith({
      database_id: databaseId,
      editors_read_only: false,
      name: "Movies",
      own_rows_only: false,
    });
    expect(await deleteDatabase({ databaseId }, options)).toEqual({
      id: databaseId,
    });
    expect(admin.workspace_databases.delete).toHaveBeenCalled();
    admin.workspace_databases.single.mockResolvedValue({ error: bad });
    admin.database_tables.single.mockResolvedValue({ error: bad });
    await expect(saveDatabase(input, options)).rejects.toThrow(
      "DATABASE_SAVE_FAILED",
    );
    await expect(deleteDatabase({ databaseId }, options)).rejects.toThrow(
      "DATABASE_DELETE_FAILED",
    );
    await expect(
      addTable({ databaseId, name: "Film" }, options),
    ).rejects.toThrow("DATABASE_TABLE_CREATE_FAILED");
  });
});

describe("typed records", () => {
  it("adds, edits, validates and drops columns against a revision", async () => {
    const { options, rpc } = setup([title], { [columnId]: "M" });
    const created = await saveColumn(
      { ...target, column: { type: "rating", name: "Stars" } },
      options,
    );
    expect(rpc).toHaveBeenCalledWith("replace_database_columns", {
      p_user_id: userId,
      p_agent_id: undefined,
      p_database_id: databaseId,
      p_table_id: tableId,
      p_columns: [title, { id: created.id, type: "rating", name: "Stars" }],
      p_revision: revision,
      p_removed_id: undefined,
    });
    await saveColumn(
      { ...target, expectedColumn: title, column: { ...title, name: "Film" } },
      options,
    );
    await expect(
      saveColumn(
        {
          ...target,
          expectedColumn: title,
          column: { ...title, type: "date" },
        },
        options,
      ),
    ).rejects.toThrow("DATABASE_INVALID_COLUMN");
    await expect(
      saveColumn({ ...target, column: { ...title, id: undefined } }, options),
    ).rejects.toThrow("DATABASE_DUPLICATE_COLUMN");
    await expect(
      saveColumn(
        {
          ...target,
          expectedColumn: { ...title, id: created.id },
          column: { ...title, id: created.id },
        },
        options,
      ),
    ).rejects.toThrow("DATABASE_CHANGED");
    await expect(
      deleteColumn(
        {
          ...target,
          columnId: created.id,
          expectedColumn: { ...title, id: created.id },
        },
        options,
      ),
    ).rejects.toThrow("DATABASE_CHANGED");
    await deleteColumn({ ...target, columnId, expectedColumn: title }, options);
    expect(rpc).toHaveBeenLastCalledWith(
      "replace_database_columns",
      expect.objectContaining({ p_columns: [], p_removed_id: columnId }),
    );
    rpc.mockResolvedValue({ error: bad });
    await expect(
      deleteColumn({ ...target, columnId, expectedColumn: title }, options),
    ).rejects.toThrow("DATABASE_SAVE_FAILED");
  });
  it("uses only the authenticated editor and target workspace role for mutations and lock renewal", async () => {
    const { options, rpc } = setup();
    options.claims = [
      { organization_id: "other", role: "workspace-admin" },
      { organization_id: workspaceId, role: "editor" },
    ];
    const forged = {
      ...row,
      ownerId: crypto.randomUUID(),
      workspaceAdmin: true,
      p_workspace_admin: true,
      values: {},
    };
    await addRow(forged, options);
    await updateRow(forged, options);
    await deleteRow(forged, options);
    await lockRow(forged, options);
    await lockRow({ ...forged, lockToken }, options);
    await releaseRow({ ...forged, lockToken }, options);
    expect(rpc).toHaveBeenCalledTimes(6);
    for (const [, args] of rpc.mock.calls) {
      expect(args).toMatchObject({
        p_user_id: userId,
        p_workspace_admin: false,
      });
      expect(args).not.toHaveProperty("ownerId");
    }
    await deleteRow(row, { ...options, claims: "admin" });
    expect(rpc.mock.lastCall![1]).toMatchObject({ p_workspace_admin: true });
  });
  it("rejects stale column edits and deletions but keeps concurrent changes to other columns", async () => {
    const renamed = { ...title, name: "Renamed" };
    const edited = { ...title, description: "Description" };
    const other = { ...title, id: crypto.randomUUID(), name: "Other" };
    const { options, rpc } = setup([renamed, other]);
    await expect(
      saveColumn({ ...target, column: edited, expectedColumn: title }, options),
    ).rejects.toThrow("DATABASE_CHANGED");
    await expect(
      deleteColumn({ ...target, columnId, expectedColumn: title }, options),
    ).rejects.toThrow("DATABASE_CHANGED");
    expect(rpc).not.toHaveBeenCalled();
    const updated = { ...renamed, description: edited.description };
    await saveColumn(
      { ...target, column: updated, expectedColumn: renamed },
      options,
    );
    expect(rpc).toHaveBeenCalledWith(
      "replace_database_columns",
      expect.objectContaining({
        p_columns: [updated, other],
        p_revision: revision,
      }),
    );
  });
  it.each([
    { type: "number", min: 10, max: 1 },
    { type: "number", min: 3, defaultValue: 1 },
    { type: "text", defaultValue: 1 },
    { type: "currency", currency: "ABC" },
    { type: "select" },
    { type: "select", options: ["a", "a"] },
    { type: "link" },
    { type: "link", targetTableId: tableId.toUpperCase() },
  ] as const)("rejects impossible column settings %o", async (config) => {
    const { options, rpc } = setup();
    await expect(
      saveColumn(
        { ...target, column: { name: "New", ...config } as DatabaseColumn },
        options,
      ),
    ).rejects.toThrow("DATABASE_INVALID_COLUMN");
    expect(rpc).not.toHaveBeenCalled();
  });
  it.each<[Partial<DatabaseColumn>, CellValue, CellValue]>([
    [{ type: "number", min: 1, max: 4 }, 4, 4.1],
    [{ type: "currency", currency: "EUR" }, 5.1, "abc"],
    [{ type: "percent" }, 25, "25%"],
    [{ type: "duration" }, 3600, -1],
    [{ type: "rating", halfStars: true }, 4.5, 4.6],
    [{ type: "rating" }, 5, 0.5],
    [{ type: "text" }, "One", "a\nb"],
    [{ type: "markdown" }, "# A\n\nB", true],
    [{ type: "phone" }, "+43 1 5678", "text"],
    [{ type: "checkbox" }, false, 1],
    [{ type: "email" }, "editor@example.test", "editor"],
    [{ type: "url" }, "https://a.test", "javascript:alert(1)"],
    [{ type: "date" }, "2028-02-29", "2027-02-29"],
    [{ type: "time" }, "23:59", "24:00"],
    [{ type: "time" }, "08:05:55", "08:75"],
    [{ type: "link", targetTableId: tableId }, rowId, rowId.toUpperCase()],
    [{ type: "select", options: ["A"] }, "A", "B"],
    [
      { type: "select", options: ["A", "B"], multiple: true },
      ["B", "A"],
      ["A", "A"],
    ],
  ])("validates %o before any mutation", async (column, valid, invalid) => {
    const { options, rpc } = setup([{ ...title, ...column }]);
    await expect(
      addRow({ ...target, values: { [columnId]: invalid } }, options),
    ).rejects.toThrow("DATABASE_INVALID_CELL");
    expect(rpc).not.toHaveBeenCalled();
    await updateRow({ ...row, values: { [columnId]: valid } }, options);
    expect(rpc).toHaveBeenCalledWith(
      "change_database_row",
      expect.objectContaining({ p_values: { [columnId]: valid } }),
    );
  });
  it("notifies only after acquiring or releasing a lease, never on renewals or denied writes", async () => {
    const { options, rpc } = setup();
    const notify = vi.fn();
    options.notifyDatabaseChange = notify;
    await lockRow(row, options);
    expect(notify).toHaveBeenCalledExactlyOnceWith(databaseId);
    expect(rpc).toHaveBeenCalledBefore(notify);
    await lockRow({ ...row, lockToken }, options);
    expect(notify).toHaveBeenCalledTimes(1);
    await releaseRow({ ...row, lockToken }, options);
    expect(notify.mock.calls).toEqual([[databaseId], [databaseId]]);
    rpc.mockResolvedValue({ error: { message: "DATABASE_ROW_LOCKED" } });
    await expect(deleteRow(row, options)).rejects.toThrow(
      "DATABASE_ROW_LOCKED",
    );
    expect(notify).toHaveBeenCalledTimes(2);
  });
  it("applies defaults only on insert, preserves explicit clearing, and renews or releases only the edit token", async () => {
    const { options, rpc, tables } = setup([
      { ...title, type: "number", defaultValue: 0 },
    ]);
    const created = await addRow({ ...target, values: {} }, options);
    expect(rpc).toHaveBeenLastCalledWith(
      "change_database_row",
      expect.objectContaining({
        p_operation: "add",
        p_row_id: created.id,
        p_values: { [columnId]: 0 },
      }),
    );
    const lease = await lockRow(row, options);
    expect(lease).toEqual({ lockToken, values: {} });
    await lockRow({ ...row, lockToken }, options);
    expect(rpc).toHaveBeenLastCalledWith("renew_database_row_lock", {
      p_database_id: databaseId,
      p_table_id: tableId,
      p_row_id: rowId,
      p_user_id: userId,
      p_token: lockToken,
      p_workspace_admin: true,
    });
    await updateRow(
      { ...row, lockToken, values: { [columnId]: null } },
      options,
    );
    expect(rpc).toHaveBeenLastCalledWith(
      "change_database_row",
      expect.objectContaining({
        p_operation: "update",
        p_token: lockToken,
        p_values: { [columnId]: null },
      }),
    );
    await releaseRow({ ...row, lockToken }, options);
    expect(rpc).toHaveBeenLastCalledWith(
      "change_database_row",
      expect.objectContaining({
        p_operation: "release",
        p_token: lockToken,
        p_user_id: userId,
      }),
    );
    expect(await deleteRow(row, options)).toEqual({ id: rowId });
    rpc.mockResolvedValue({ error: { message: "DATABASE_ROW_LOCKED" } });
    await expect(deleteRow(row, options)).rejects.toThrow(
      "DATABASE_ROW_LOCKED",
    );
    await expect(
      updateRow({ ...row, values: { [crypto.randomUUID()]: 1 } }, options),
    ).rejects.toThrow("DATABASE_INVALID_CELL");
    tables.visible_database_tables.maybeSingle.mockResolvedValue({
      error: bad,
    });
    await expect(updateRow({ ...row, values: {} }, options)).rejects.toThrow(
      "NOT_AUTHORIZED",
    );
  });
});

describe("optional time columns", () => {
  const date: DatabaseColumn = {
    id: crypto.randomUUID(),
    name: "Start",
    type: "date",
  };
  const time: DatabaseColumn = {
    id: crypto.randomUUID(),
    name: "Time",
    type: "time",
  };
  const paired = { ...date, timeColumnId: time.id };
  const values = { [date.id]: "2027-05-06", [time.id]: "00:00" };

  it("creates a time column next to an existing date in a single schema revision", async () => {
    const { options, rpc } = setup([date, title], { [date.id]: "2027-05-06" });
    await saveColumn(
      {
        ...target,
        column: date,
        expectedColumn: date,
        newTimeColumnName: "  Time ",
      },
      options,
    );
    expect(rpc).toHaveBeenCalledTimes(1);
    const [saved, created] = rpc.mock.lastCall![1].p_columns;
    expect(created).toEqual({
      name: "Time",
      type: "time",
      id: expect.any(String),
    });
    expect(created.id).not.toBe(date.id);
    expect(rpc).toHaveBeenCalledWith("replace_database_columns", {
      p_user_id: userId,
      p_agent_id: undefined,
      p_database_id: databaseId,
      p_table_id: tableId,
      p_columns: [{ ...date, timeColumnId: created.id }, created, title],
      p_revision: revision,
      p_removed_id: undefined,
    });
    expect(saved).not.toHaveProperty("newTimeColumnName");
  });

  it("links and unlinks existing date and time columns without removing values", async () => {
    for (const [before, after] of [
      [date, paired],
      [paired, date],
    ] as const) {
      const { options, rpc } = setup([time, before], values);
      await saveColumn(
        { ...target, column: after, expectedColumn: before },
        options,
      );
      expect(rpc).toHaveBeenCalledTimes(1);
      expect(rpc).toHaveBeenCalledWith(
        "replace_database_columns",
        expect.objectContaining({
          p_columns: [time, after],
          p_removed_id: undefined,
        }),
      );
    }
  });

  it("removes just the deleted column and unlinks its counterpart", async () => {
    for (const [removed, remaining] of [
      [paired, time],
      [time, date],
    ] as const) {
      const { options, rpc } = setup([paired, time], values);
      await deleteColumn(
        {
          ...target,
          columnId: removed.id,
          expectedColumn: removed,
        },
        options,
      );
      expect(rpc).toHaveBeenCalledWith(
        "replace_database_columns",
        expect.objectContaining({
          p_columns: [remaining],
          p_removed_id: removed.id,
        }),
      );
    }
  });

  it("rejects foreign, incompatible, ambiguous and shared time columns even when cells are empty", async () => {
    const definitions = [title, paired, time];
    const { options, rpc } = setup(definitions);
    for (const change of [
      { column: { ...date, timeColumnId: crypto.randomUUID() } },
      { column: { ...date, timeColumnId: title.id } },
      { column: { ...title, timeColumnId: time.id } },
      { column: { ...time, type: "text" } },
      { column: { type: "date", name: "Finish", timeColumnId: time.id } },
      { column: paired, newTimeColumnName: "Another" },
      { column: title, newTimeColumnName: "Another" },
    ] as const) {
      const id = "id" in change.column ? change.column.id : undefined;
      await expect(
        saveColumn(
          {
            ...target,
            ...change,
            expectedColumn: definitions.find((item) => item.id === id),
          },
          options,
        ),
      ).rejects.toThrow("DATABASE_INVALID_COLUMN");
    }
    for (const newTimeColumnName of [title.name, date.name, time.name])
      await expect(
        saveColumn(
          {
            ...target,
            column: date,
            expectedColumn: paired,
            newTimeColumnName,
          },
          options,
        ),
      ).rejects.toThrow("DATABASE_DUPLICATE_COLUMN");
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("private cell attachments", () => {
  const fileColumn: DatabaseColumn = { ...title, type: "attachment" };
  const raw = new File(["contents"], "name.txt");
  const attach = { ...target, columnId, file: raw };
  const liveRow = (
    file: Awaited<ReturnType<typeof uploadDatabaseAttachment>>,
  ) => ({
    id: rowId,
    owner_id: userId,
    values: { [columnId]: [file] },
    database_tables: {
      database_id: databaseId,
      columns: [fileColumn],
      own_rows_only: false,
    },
  });
  it("fails closed for detached files, retired objects and mismatched immutable metadata", async () => {
    const { options, admin, tables, download } = setup([fileColumn]);
    const file = await uploadDatabaseAttachment(attach, options);
    const request = { ...target, path: file.path };
    tables.visible_database_rows.maybeSingle.mockResolvedValue({
      data: liveRow(file),
    });
    const binding = admin.database_attachments;
    for (const result of [
      { data: null },
      { error: bad },
      { data: { metadata: { ...file, path: file.path + "-other" } } },
      { data: { metadata: { ...file, name: "different.txt" } } },
      { data: { metadata: { ...file, size: file.size + 1 } } },
    ]) {
      binding.maybeSingle.mockResolvedValueOnce(result);
      await expect(
        downloadDatabaseAttachment(request, options),
      ).rejects.toThrow("DATABASE_ATTACHMENT_DOWNLOAD_FAILED");
    }
    expect(binding.eq).toHaveBeenCalledWith("path", file.path);
    expect(binding.eq).toHaveBeenCalledWith("row_id", rowId);
    expect(binding.eq).toHaveBeenCalledWith("history_table_id", tableId);
    expect(download).not.toHaveBeenCalled();
    binding.maybeSingle.mockResolvedValue({ data: { metadata: file } });
    tables.visible_database_rows.maybeSingle.mockResolvedValueOnce({
      data: { ...liveRow(file), values: {} },
    });
    await expect(downloadDatabaseAttachment(request, options)).rejects.toThrow(
      "DATABASE_ATTACHMENT_DOWNLOAD_FAILED",
    );
    expect(download).not.toHaveBeenCalled();
    download.mockResolvedValueOnce({ data: new Blob(["truncated"]) });
    await expect(downloadDatabaseAttachment(request, options)).rejects.toThrow(
      "DATABASE_ATTACHMENT_DOWNLOAD_FAILED",
    );
  });
  it("rechecks the actor's current policy on the live attachment reference before downloading", async () => {
    const actor = { ...title, id: crypto.randomUUID() };
    const { options, tables, download, admin } = setup([fileColumn, actor]);
    const file = await uploadDatabaseAttachment(attach, options);
    const request = { ...target, path: file.path };
    const viewer = {
      ...options,
      claims: [{ organization_id: workspaceId, role: "user" as const }],
    };
    const source = (assignee: string) => ({
      id: rowId,
      values: { [actor.id]: assignee, [columnId]: [file] },
      database_tables: {
        columns: [fileColumn, actor],
        row_access: {
          userRead: {
            mode: "filter",
            filters: [{ columnId: actor.id, operator: "isCurrentUser" }],
          },
          editorRead: { mode: "all" },
          editorWrite: { mode: "all" },
        },
      },
    });
    tables.visible_database_rows.maybeSingle
      .mockResolvedValueOnce({ data: source(crypto.randomUUID()) })
      .mockResolvedValueOnce({ data: source(userId) });
    await expect(downloadDatabaseAttachment(request, viewer)).rejects.toThrow(
      "DATABASE_ATTACHMENT_DOWNLOAD_FAILED",
    );
    expect(download).not.toHaveBeenCalled();
    expect(admin.database_attachments.maybeSingle).not.toHaveBeenCalled();
    admin.database_attachments.maybeSingle.mockResolvedValue({
      data: { metadata: file },
    });
    await downloadDatabaseAttachment(request, viewer);
    expect(download).toHaveBeenCalledTimes(1);
  });
  it.each([true, false])(
    "denies every editor write before privileged calls, retaining reads (own rows %s)",
    async (ownRowsOnly) => {
      const { options, tables, rpc, upload, download, admin } = setup([
        fileColumn,
      ]);
      tables.visible_database_tables.maybeSingle.mockResolvedValue({
        data: {
          columns: [fileColumn],
          own_rows_only: ownRowsOnly,
          editors_read_only: true,
        },
      });
      const editor = {
        ...options,
        claims: [
          { organization_id: workspaceId, role: "editor" as const },
          { organization_id: "other", role: "workspace-admin" as const },
        ],
      };
      const forged = { ...row, values: {}, editorsReadOnly: false };
      for (const operation of [
        () => addRow(forged, editor),
        () => lockRow(forged, editor),
        () => lockRow({ ...forged, lockToken }, editor),
        () => releaseRow({ ...forged, lockToken }, editor),
        () => updateRow(forged, editor),
        () => deleteRow(forged, editor),
        () => uploadDatabaseAttachment(attach, editor),
      ])
        await expect(operation()).rejects.toThrow("NOT_AUTHORIZED");
      expect(rpc).not.toHaveBeenCalled();
      expect(upload).not.toHaveBeenCalled();
      expect(options.supabaseServiceRole.from).not.toHaveBeenCalled();
      const file = await uploadDatabaseAttachment(attach, options);
      tables.visible_database_rows.maybeSingle.mockResolvedValue({
        data: liveRow(file),
      });
      admin.database_attachments.maybeSingle.mockResolvedValue({
        data: { metadata: file },
      });
      await downloadDatabaseAttachment({ ...target, path: file.path }, editor);
      expect(download).toHaveBeenCalledTimes(1);
      await deleteRow(row, options);
      await deleteRow(row, { ...options, claims: "admin" });
      expect(rpc).toHaveBeenCalledTimes(2);
    },
  );
  it("checks current row access before downloading or retaining an attachment, even with an older session", async () => {
    const { options, admin, tables, rpc, download } = setup([fileColumn]);
    const file = await uploadDatabaseAttachment(attach, options);
    const request = { ...target, path: file.path };
    const values = { [columnId]: [file] };
    admin.database_attachments.maybeSingle.mockResolvedValue({ data: null });
    const privateRow = {
      id: rowId,
      values,
      database_tables: { database_id: databaseId, own_rows_only: true },
      owner_id: crypto.randomUUID(),
    };
    tables.visible_database_rows.maybeSingle.mockResolvedValue({
      data: privateRow,
    });
    const editor = {
      ...options,
      claims: [{ organization_id: workspaceId, role: "editor" as const }],
    };
    await expect(downloadDatabaseAttachment(request, editor)).rejects.toThrow(
      "DATABASE_ATTACHMENT_DOWNLOAD_FAILED",
    );
    await expect(updateRow({ ...row, values }, editor)).rejects.toThrow(
      "DATABASE_ATTACHMENT_INVALID",
    );
    expect(download).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
    admin.database_attachments.maybeSingle.mockResolvedValue({
      data: { metadata: file },
    });
    await downloadDatabaseAttachment(request, options);
    tables.visible_database_rows.maybeSingle.mockResolvedValueOnce({
      data: { ...privateRow, owner_id: userId },
    });
    await downloadDatabaseAttachment(request, editor);
    expect(download).toHaveBeenCalledTimes(2);
  });
  it("stages immutable metadata, enforces ownership and downloads only referenced paths", async () => {
    const { options, admin, tables, download } = setup([fileColumn]);
    const file = await uploadDatabaseAttachment(attach, options);
    const request = { ...target, path: file.path };
    expect(file.type).toBe("application/octet-stream");
    expect(admin.database_attachments.insert).toHaveBeenCalledWith({
      path: file.path,
      metadata: file,
      user_id: userId,
    });
    const values = { [columnId]: [file] };
    await addRow({ ...target, values }, options);
    expect(admin.database_attachments.eq).toHaveBeenCalledWith(
      "user_id",
      userId,
    );
    expect(admin.database_attachments.is).toHaveBeenCalledWith("row_id", null);
    expect(admin.database_attachments.is).toHaveBeenCalledWith(
      "history_table_id",
      null,
    );
    admin.database_attachments.maybeSingle.mockResolvedValue({ data: null });
    tables.visible_database_rows.maybeSingle.mockResolvedValue({
      data: liveRow(file),
    });
    await updateRow({ ...row, values }, options);
    await expect(
      updateRow(
        { ...row, values: { [columnId]: [{ ...file, name: "forged.txt" }] } },
        options,
      ),
    ).rejects.toThrow("DATABASE_ATTACHMENT_INVALID");
    await expect(addRow({ ...target, values }, options)).rejects.toThrow(
      "DATABASE_ATTACHMENT_INVALID",
    );
    // RLS hides private and detached cells even if their path is known.
    tables.visible_database_rows.maybeSingle.mockResolvedValueOnce({
      data: null,
    });
    await expect(updateRow({ ...row, values }, options)).rejects.toThrow(
      "DATABASE_ATTACHMENT_INVALID",
    );
    admin.database_attachments.maybeSingle.mockResolvedValueOnce({
      error: bad,
    });
    await expect(updateRow({ ...row, values }, options)).rejects.toThrow(
      "DATABASE_ATTACHMENT_INVALID",
    );
    await expect(
      updateRow({ ...row, values: { [columnId]: [file, file] } }, options),
    ).rejects.toThrow("DATABASE_INVALID_CELL");
    await expect(
      downloadDatabaseAttachment(
        { ...request, path: file.path + "/../x" },
        options,
      ),
    ).rejects.toThrow("DATABASE_ATTACHMENT_INVALID");
    await expect(
      downloadDatabaseAttachment({ ...request, tableId: rowId }, options),
    ).rejects.toThrow("DATABASE_ATTACHMENT_INVALID");
    admin.database_attachments.maybeSingle.mockResolvedValue({
      data: { metadata: file },
    });
    const body = await downloadDatabaseAttachment(request, options);
    expect(await body.text()).toBe("contents");
    expect(tables.visible_database_rows.contains).toHaveBeenCalledWith(
      "values",
      {
        [columnId]: [{ path: file.path }],
      },
    );
    tables.visible_database_rows.maybeSingle.mockResolvedValueOnce({
      data: null,
    });
    await expect(downloadDatabaseAttachment(request, options)).rejects.toThrow(
      "DATABASE_ATTACHMENT_DOWNLOAD_FAILED",
    );
    expect(download).toHaveBeenCalledTimes(1);
    download.mockResolvedValue({ error: bad });
    await expect(downloadDatabaseAttachment(request, options)).rejects.toThrow(
      "DATABASE_ATTACHMENT_DOWNLOAD_FAILED",
    );
  });
  it.each([
    ["image/png", "\x89PNG\r\n\x1a\n"],
    ["image/jpeg", "\xff\xd8\xff"],
    ["image/gif", "GIF89a"],
    ["image/webp", "RIFF0000WEBP"],
    ["image/avif", "0000ftypavif"],
  ])("checks %s content before creating a draft", async (type, signature) => {
    const { options, upload } = setup([{ ...fileColumn, imagesOnly: true }]);
    await expect(uploadDatabaseAttachment(attach, options)).rejects.toThrow(
      "DATABASE_INVALID_CELL",
    );
    await expect(
      uploadDatabaseAttachment(
        { ...attach, file: new File(["text"], "x", { type }) },
        options,
      ),
    ).rejects.toThrow("DATABASE_ATTACHMENT_INVALID");
    await uploadDatabaseAttachment(
      {
        ...attach,
        file: new File([Buffer.from(signature, "latin1")], "x", { type }),
      },
      options,
    );
    expect(upload).toHaveBeenCalledTimes(1);
  });
  it("keeps registry and storage details out of failures", async () => {
    const { options, admin, upload } = setup([fileColumn]);
    admin.database_attachments.insert.mockResolvedValueOnce({ error: bad });
    await expect(uploadDatabaseAttachment(attach, options)).rejects.toThrow(
      "DATABASE_ATTACHMENT_UPLOAD_FAILED",
    );
    expect(upload).not.toHaveBeenCalled();
    upload.mockResolvedValue({ error: bad });
    await expect(uploadDatabaseAttachment(attach, options)).rejects.toThrow(
      "DATABASE_ATTACHMENT_UPLOAD_FAILED",
    );
  });
  it("cleans up only detached expired files and preserves retries on Storage failure", async () => {
    const drafts = database({
      database_attachments: { data: [{ path: "test" }] },
    });
    const files = drafts.builders.database_attachments;
    const remove = vi
      .fn()
      .mockResolvedValueOnce({ error: bad })
      .mockResolvedValue({ error: null });
    const supabase = {
      ...drafts.supabase,
      storage: { from: () => ({ remove }) },
    } as never;
    const cleanup = () => cleanupDatabaseAttachments({ supabase });
    await expect(cleanup()).rejects.toThrow(
      "DATABASE_ATTACHMENT_CLEANUP_FAILED",
    );
    expect(files.delete).not.toHaveBeenCalled();
    await cleanup();
    expect(files.is).toHaveBeenCalledWith("row_id", null);
    expect(files.is).toHaveBeenCalledWith("history_table_id", null);
    expect(files.lt).toHaveBeenCalledWith("expires_at", "now");
    expect(remove).toHaveBeenCalledWith(["test"]);
    expect(files.in).toHaveBeenCalledWith("path", ["test"]);
    files.limit
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ error: bad });
    await cleanup();
    expect(remove).toHaveBeenCalledTimes(2);
    await expect(cleanup()).rejects.toThrow(
      "DATABASE_ATTACHMENT_CLEANUP_FAILED",
    );
    files.delete.mockReturnValueOnce(query({ error: bad }));
    await expect(cleanup()).rejects.toThrow(
      "DATABASE_ATTACHMENT_CLEANUP_FAILED",
    );
  });
  it("skips drafts bound to rows or retained for history during cleanup", async () => {
    const drafts = database({
      database_attachments: {
        data: [{ path: "live" }, { path: "retained" }, { path: "expired" }],
      },
    });
    const files = drafts.builders.database_attachments;
    const expired = query({ data: [{ path: "expired" }] });
    const deleted = query();
    files.update
      .mockReturnValueOnce(expired)
      .mockReturnValueOnce(query({ data: [] }))
      .mockReturnValueOnce(query({ error: bad }));
    files.delete.mockReturnValue(deleted);
    const remove = vi.fn().mockResolvedValue({ error: null });
    const supabase = {
      ...drafts.supabase,
      storage: { from: () => ({ remove }) },
    } as never;
    await cleanupDatabaseAttachments({ supabase });
    expect(files.update).toHaveBeenCalledWith({ expires_at: "-infinity" });
    expect(expired.in).toHaveBeenCalledWith("path", [
      "live",
      "retained",
      "expired",
    ]);
    expect(expired.is).toHaveBeenCalledWith("row_id", null);
    expect(expired.is).toHaveBeenCalledWith("history_table_id", null);
    expect(expired.lt).toHaveBeenCalledWith("expires_at", "now");
    expect(expired.select).toHaveBeenCalledWith("path");
    expect(remove).toHaveBeenCalledWith(["expired"]);
    expect(deleted.in).toHaveBeenCalledWith("path", ["expired"]);
    await cleanupDatabaseAttachments({ supabase });
    await expect(cleanupDatabaseAttachments({ supabase })).rejects.toThrow(
      "DATABASE_ATTACHMENT_CLEANUP_FAILED",
    );
    expect(remove).toHaveBeenCalledTimes(1);
    expect(files.delete).toHaveBeenCalledTimes(1);
  });
});

describe("workspace database events", () => {
  it("denies the old shared revision room even to a member who can read the database", async () => {
    const { options } = setup();
    expect(
      await getRealtimeDocumentPermission(
        "workspace_database___" + databaseId,
        options,
      ),
    ).toBeUndefined();
  });
});
