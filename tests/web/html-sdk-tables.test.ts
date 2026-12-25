import "./client-setup";
import { beforeEach, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import {
  executeTable,
  tableRequestSchema,
} from "../../apps/web/lib/htmlSdk/tables";
import { database, query } from "../helpers/supabase";

const io = vi.hoisted(() => ({
  auth: vi.fn(),
  client: vi.fn(),
  notify: vi.fn(),
  service: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock(
  "@schornio/aibox-realtime/documents/database/notifyDatabaseChange",
  () => ({
    notifyDatabaseChange: io.notify,
  }),
);
vi.mock("@/lib/platformMcp/getAuthorizationUser", () => ({
  getAuthorizationUser: io.auth,
}));
vi.mock("@/lib/supabase/createSupabaseServerClient", () => ({
  createSupabaseServerClient: io.client,
}));
vi.mock("@/lib/supabase/createSupabaseServiceRoleClient", () => ({
  createSupabaseServiceRoleClient: io.service,
}));

const databaseId = crypto.randomUUID();
const tableId = crypto.randomUUID();
const target = { type: "table", databaseId, tableId } as const;
const db = {
  id: databaseId,
  name: "Kino",
  description: "",
  organization_id: "a",
};
const column = { id: crypto.randomUUID(), name: "Titel", type: "text" };
const link = { id: crypto.randomUUID(), name: "Kritik", type: "link" };
const table = {
  id: tableId,
  name: "Film",
  editors_read_only: false,
  own_rows_only: false,
  columns: [column, { ...link, targetTableId: crypto.randomUUID() }],
};
const rowId = crypto.randomUUID();
const values = { [column.id]: "Metropolis" };
const user = { id: crypto.randomUUID() };
const call = (op: string, input = {}) =>
  executeTable(
    tableRequestSchema.parse({ op, resource: "films", ...input }),
    target,
  );

function setup(role: "user" | "editor" | "workspace-admin" = "user") {
  const { supabase, builders } = database({
    workspace_databases: { data: [db] },
    visible_workspace_databases: { data: db },
    visible_database_tables: { data: [table] },
    visible_database_rows: {
      data: [
        {
          id: rowId,
          values,
          lock_user_id: "private",
          owner_id: user.id,
          owner_name: "private owner",
          lock_avatar_url: "private",
          lock_expires_at: new Date(Date.now() + 60000).toISOString(),
        },
        { id: crypto.randomUUID(), values: {} },
      ],
    },
  });
  builders.visible_workspace_databases!.maybeSingle.mockReturnValue(
    query({ data: { ...db, revision: crypto.randomUUID() } }),
  );
  builders.visible_database_tables!.maybeSingle.mockReturnValue(
    query({ data: table }),
  );
  io.client.mockResolvedValue(supabase);
  io.service.mockReturnValue({ rpc: io.rpc });
  io.rpc.mockResolvedValue({ data: {} });
  io.auth.mockResolvedValue({
    user,
    claims: [
      { organization_id: "a", role },
      { organization_id: "other", role: "workspace-admin" },
    ],
  });
  return builders;
}

beforeEach(() => vi.clearAllMocks());

it("returns only the requested page and omits editor metadata and other table IDs", async () => {
  const db = setup();
  await expect(call("table.list", { offset: 2, limit: 1 })).resolves.toEqual({
    columns: [column, link],
    rows: [{ id: rowId, values }],
    nextOffset: 3,
  });
  expect(db.visible_database_tables!.eq).toHaveBeenCalledWith(
    "database_id",
    databaseId,
  );
  expect(db.visible_database_tables!.in).toHaveBeenCalledWith("id", [tableId]);
  expect(db.visible_database_rows!.eq).toHaveBeenCalledWith(
    "table_id",
    tableId,
  );
  expect(db.visible_database_rows!.select.mock.calls[0][0]).not.toMatch(
    /owner_id|owner_name/,
  );
  expect(db.visible_database_rows!.range).toHaveBeenCalledWith(2, 3);
  await call("table.list");
  expect(db.visible_database_rows!.range).toHaveBeenLastCalledWith(0, 100);
  await expect(call("table.get", { rowId })).resolves.toEqual({
    id: rowId,
    values,
  });
  expect(db.visible_database_rows!.eq).toHaveBeenCalledWith("id", rowId);
  db.visible_database_rows!.throwOnError.mockResolvedValueOnce({ data: [] });
  await expect(call("table.get", { rowId })).resolves.toBeNull();
  expect(io.rpc).not.toHaveBeenCalled();
  expect(io.notify).not.toHaveBeenCalled();
});

it.each(["user", "editor"] as const)(
  "reports the %s's private row permissions without loading owner profiles",
  async (role) => {
    const db = setup(role);
    db.visible_database_tables!.throwOnError.mockResolvedValue({
      data: [{ ...table, own_rows_only: true }],
    });
    const row = { id: rowId, values, isMine: true };
    const page = await call("table.list", { limit: 1 });
    expect(page).toEqual({
      canEdit: role === "editor",
      canViewAll: false,
      editorsReadOnly: false,
      ownRowsOnly: true,
      columns: [column, link],
      rows: [row],
      nextOffset: 1,
    });
    expect(await call("table.get", { rowId })).toEqual(row);
    expect(db.visible_database_rows!.eq).toHaveBeenCalledWith(
      "owner_id",
      user.id,
    );
    expect(db.visible_database_rows!.select.mock.calls[0][0]).not.toMatch(
      /owner_id|owner_name/,
    );
    expect(JSON.stringify(page)).not.toContain(user.id);
    expect(JSON.stringify(page)).not.toContain("private");
  },
);

it("returns only other owners' display names to the target workspace administrator", async () => {
  const db = setup("workspace-admin");
  const otherId = crypto.randomUUID();
  const legacyId = crypto.randomUUID();
  const otherOwner = crypto.randomUUID();
  const other = {
    id: otherId,
    values,
    owner_id: otherOwner,
    owner_name: "Ada",
  };
  db.visible_database_tables!.throwOnError.mockResolvedValue({
    data: [{ ...table, own_rows_only: true }],
  });
  db.visible_database_rows!.throwOnError.mockResolvedValueOnce({
    data: [
      { id: rowId, values, owner_id: user.id, owner_name: "private" },
      other,
      { id: legacyId, values, owner_id: null, owner_name: null },
    ],
  });
  const page = await call("table.list");
  expect(page).toEqual({
    canEdit: true,
    canViewAll: true,
    editorsReadOnly: false,
    ownRowsOnly: true,
    columns: [column, link],
    rows: [
      { id: rowId, values, isMine: true },
      { id: otherId, values, isMine: false, ownerName: "Ada" },
      { id: legacyId, values, isMine: false },
    ],
  });
  expect(db.visible_database_rows!.eq).not.toHaveBeenCalledWith(
    "owner_id",
    user.id,
  );
  expect(db.visible_database_rows!.select.mock.calls[0][0]).toContain(
    "owner_id,owner_name",
  );
  expect(JSON.stringify(page)).not.toContain(otherOwner);
  expect(JSON.stringify(page)).not.toContain(user.id);
  db.visible_database_rows!.throwOnError.mockResolvedValueOnce({
    data: [other],
  });
  expect(await call("table.get", { rowId: otherId })).toEqual({
    id: otherId,
    values,
    isMine: false,
    ownerName: "Ada",
  });
  io.auth.mockResolvedValue({ user, claims: "admin" });
  db.visible_database_rows!.throwOnError.mockResolvedValueOnce({
    data: [{ ...other, owner_name: null }],
  });
  expect(await call("table.get", { rowId: otherId })).toEqual({
    id: otherId,
    values,
    isMine: false,
  });
});

it.each(["user", "editor", "workspace-admin"] as const)(
  "returns accurate access on shared write-protected tables without owner data for %s",
  async (role) => {
    const db = setup(role);
    db.visible_database_tables!.throwOnError.mockResolvedValue({
      data: [{ ...table, editors_read_only: true }],
    });
    expect(await call("table.list", { limit: 1 })).toEqual({
      canEdit: role === "workspace-admin",
      canViewAll: true,
      editorsReadOnly: true,
      ownRowsOnly: false,
      columns: [column, link],
      rows: [{ id: rowId, values }],
      nextOffset: 1,
    });
    expect(await call("table.get", { rowId })).toEqual({ id: rowId, values });
    expect(db.visible_database_rows!.eq).not.toHaveBeenCalledWith(
      "owner_id",
      user.id,
    );
    expect(db.visible_database_rows!.select.mock.calls[0][0]).not.toMatch(
      /owner_id|owner_name/,
    );
  },
);

it("rechecks write protection at execution while preserving an editor's private reads", async () => {
  const db = setup("editor");
  const protectedTable = {
    ...table,
    own_rows_only: true,
    editors_read_only: true,
  };
  db.visible_database_tables!.throwOnError.mockResolvedValue({
    data: [protectedTable],
  });
  db.visible_database_tables!.maybeSingle.mockResolvedValue({
    data: protectedTable,
  });
  expect(await call("table.list", { limit: 1 })).toEqual({
    canEdit: false,
    canViewAll: false,
    editorsReadOnly: true,
    ownRowsOnly: true,
    columns: [column, link],
    rows: [{ id: rowId, values, isMine: true }],
    nextOffset: 1,
  });
  for (const [op, args] of [
    ["table.create", { values }],
    ["table.update", { rowId, values }],
    ["table.delete", { rowId }],
  ] as const)
    await expect(call(op, args)).rejects.toThrow("NOT_AUTHORIZED");
  expect(io.rpc).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
  io.auth.mockResolvedValue({ user, claims: "admin" });
  expect(await call("table.delete", { rowId })).toEqual({ id: rowId });
});
it("applies the current role filter rather than an implicit owner constraint for SDK reads", async () => {
  const db = setup("editor");
  const rowAccess = {
    userRead: { mode: "none" },
    editorRead: {
      mode: "filter",
      filters: [
        { columnId: column.id, operator: "equals", value: "Metropolis" },
      ],
    },
    editorWrite: { mode: "own" },
  };
  db.visible_database_tables!.throwOnError.mockResolvedValue({
    data: [{ ...table, row_access: rowAccess }],
  });
  const foreign = {
    id: rowId,
    values,
    owner_id: crypto.randomUUID(),
    owner_name: "private",
  };
  db.visible_database_rows!.throwOnError.mockResolvedValue({
    data: [
      {
        id: crypto.randomUUID(),
        values: { [column.id]: "Other" },
        owner_id: user.id,
      },
      foreign,
    ],
  });
  expect(await call("table.list")).toEqual({
    canEdit: true,
    canViewAll: false,
    editorsReadOnly: false,
    ownRowsOnly: false,
    columns: [column, link],
    rows: [{ id: rowId, values }],
  });
  expect(db.visible_database_rows!.eq).not.toHaveBeenCalledWith(
    "owner_id",
    user.id,
  );
  io.auth.mockResolvedValue({
    user,
    claims: [{ organization_id: "a", role: "user" }],
  });
  expect(await call("table.list")).toMatchObject({
    canEdit: false,
    canViewAll: false,
    rows: [],
  });
  expect(db.visible_database_rows!.select).toHaveBeenCalledTimes(1);
});

it("checks table membership for reads, and rejects revoked roles", async () => {
  const db = setup();
  db.visible_database_tables!.throwOnError.mockResolvedValueOnce({ data: [] });
  await expect(call("table.list")).rejects.toThrow("TABLE_UNAVAILABLE");
  io.auth.mockResolvedValue({ user, claims: [] });
  await expect(call("table.get", { rowId })).rejects.toThrow("NOT_AUTHORIZED");
  expect(db.visible_database_rows!.select).not.toHaveBeenCalled();
});

it("rejects write attempts by readers, including administrators of another workspace", async () => {
  setup();
  await expect(call("table.create", { values })).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  await expect(call("table.update", { rowId, values })).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  await expect(call("table.delete", { rowId })).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  expect(io.service).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("routes writes through the editor's row operations and respects locks", async () => {
  setup("editor");
  const created = await call("table.create", { values });
  expect(created).toEqual({ id: expect.any(String) });
  const target = {
    p_database_id: databaseId,
    p_table_id: tableId,
    p_user_id: user.id,
    p_token: undefined,
    p_workspace_admin: false,
  };
  expect(io.rpc).toHaveBeenCalledWith(
    "change_database_row",
    expect.objectContaining({
      ...target,
      p_operation: "add",
      p_values: values,
      p_row_id: expect.any(String),
    }),
  );
  const patch = { [column.id]: null };
  await expect(call("table.update", { rowId, values: patch })).resolves.toEqual(
    { id: rowId },
  );
  expect(io.rpc).toHaveBeenLastCalledWith(
    "change_database_row",
    expect.objectContaining({
      ...target,
      p_operation: "update",
      p_values: patch,
      p_row_id: rowId,
    }),
  );
  await expect(call("table.delete", { rowId })).resolves.toEqual({ id: rowId });
  expect(io.rpc).toHaveBeenLastCalledWith(
    "change_database_row",
    expect.objectContaining({
      ...target,
      p_operation: "delete",
      p_row_id: rowId,
    }),
  );
  io.rpc.mockResolvedValueOnce({ error: { message: "DATABASE_ROW_LOCKED" } });
  await expect(call("table.update", { rowId, values })).rejects.toThrow(
    "DATABASE_ROW_LOCKED",
  );
  expect(io.notify.mock.calls).toEqual([
    [databaseId],
    [databaseId],
    [databaseId],
  ]);
  expect(revalidatePath).toHaveBeenCalledTimes(3);
  expect(revalidatePath).toHaveBeenCalledWith(`/app/databases/${databaseId}`);
});

it.each(["table.create", "table.update", "table.delete"])(
  "binds %s to the reviewed columns and values until commit",
  async (op) => {
    setup("editor");
    const review = {
      columns: [{ ...column, type: "text" as const }],
      values: op === "table.create" ? {} : values,
    };
    const request = tableRequestSchema.parse({
      op,
      resource: "films",
      ...(op !== "table.create" && { rowId }),
      ...(op !== "table.delete" && { values: { [column.id]: "New" } }),
    });
    io.rpc.mockResolvedValueOnce({ error: { message: "DATABASE_CHANGED" } });
    await expect(executeTable(request, target, review)).rejects.toThrow(
      "DATABASE_CHANGED",
    );
    expect(io.rpc).toHaveBeenCalledExactlyOnceWith(
      "change_reviewed_database_row",
      expect.objectContaining({
        p_database_id: databaseId,
        p_table_id: tableId,
        p_user_id: user.id,
        p_workspace_admin: false,
        p_columns: review.columns,
        p_expected_values: review.values,
        p_operation: op === "table.create" ? "add" : op.slice(6),
      }),
    );
    expect(io.notify).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  },
);

it("refuses target overrides, lock tokens and unbounded or malformed requests", () => {
  for (const invalid of [
    { op: "table.list", databaseId },
    { op: "table.list", limit: 101 },
    { op: "table.list", rowViewer: { claims: "admin", userId: user.id } },
    { op: "table.get", rowId, canViewAll: true },
    { op: "table.list", offset: -1 },
    { op: "table.create", values: { title: "M" } },
    { op: "table.create", values, ownerId: crypto.randomUUID() },
    { op: "table.update", rowId, values, ownRowsOnly: false },
    { op: "table.update", rowId, values, editorsReadOnly: false },
    { op: "table.update", rowId, values, lockToken: crypto.randomUUID() },
    { op: "table.update", rowId, values, review: { columns: [], values } },
    { op: "table.delete", rowId, tableId },
    { op: "table.get", rowId: "x" },
  ])
    expect(
      tableRequestSchema.safeParse({ resource: "films", ...invalid }).success,
    ).toBe(false);
});
