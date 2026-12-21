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
  service: vi.fn(),
  rpc: vi.fn(),
}));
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

function setup(role: "user" | "editor" = "user") {
  const { supabase, builders } = database({
    workspace_databases: { data: [db] },
    database_tables: { data: [table] },
    database_rows: {
      data: [
        {
          id: rowId,
          values,
          lock_user_id: "private",
          lock_avatar_url: "private",
          lock_expires_at: new Date(Date.now() + 60000).toISOString(),
        },
        { id: crypto.randomUUID(), values: {} },
      ],
    },
  });
  builders.workspace_databases!.maybeSingle.mockReturnValue(
    query({ data: db }),
  );
  builders.database_tables!.maybeSingle.mockReturnValue(query({ data: table }));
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
  expect(db.database_tables!.eq).toHaveBeenCalledWith(
    "database_id",
    databaseId,
  );
  expect(db.database_tables!.in).toHaveBeenCalledWith("id", [tableId]);
  expect(db.database_rows!.eq).toHaveBeenCalledWith("table_id", tableId);
  expect(db.database_rows!.range).toHaveBeenCalledWith(2, 3);
  await call("table.list");
  expect(db.database_rows!.range).toHaveBeenLastCalledWith(0, 100);
  await expect(call("table.get", { rowId })).resolves.toEqual({
    id: rowId,
    values,
  });
  expect(db.database_rows!.eq).toHaveBeenCalledWith("id", rowId);
  db.database_rows!.throwOnError.mockResolvedValueOnce({ data: [] });
  await expect(call("table.get", { rowId })).resolves.toBeNull();
  expect(io.rpc).not.toHaveBeenCalled();
});

it("checks table membership for reads, and rejects revoked roles", async () => {
  const db = setup();
  db.database_tables!.throwOnError.mockResolvedValueOnce({ data: [] });
  await expect(call("table.list")).rejects.toThrow("TABLE_UNAVAILABLE");
  io.auth.mockResolvedValue({ user, claims: [] });
  await expect(call("table.get", { rowId })).rejects.toThrow("NOT_AUTHORIZED");
  expect(db.database_rows!.select).not.toHaveBeenCalled();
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
  expect(revalidatePath).toHaveBeenCalledTimes(3);
  expect(revalidatePath).toHaveBeenCalledWith(`/app/databases/${databaseId}`);
});

it("refuses target overrides, lock tokens and unbounded or malformed requests", () => {
  for (const invalid of [
    { op: "table.list", databaseId },
    { op: "table.list", limit: 101 },
    { op: "table.list", offset: -1 },
    { op: "table.create", values: { title: "M" } },
    { op: "table.update", rowId, values, lockToken: crypto.randomUUID() },
    { op: "table.delete", rowId, tableId },
    { op: "table.get", rowId: "x" },
  ])
    expect(
      tableRequestSchema.safeParse({ resource: "films", ...invalid }).success,
    ).toBe(false);
});
