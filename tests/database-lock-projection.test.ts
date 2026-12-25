import { expect, it, vi } from "vitest";
import { database } from "./helpers/supabase";
import type { DatabaseOptions } from "../packages/database/src/database/_types";
import { lockRow } from "../packages/database/src/database/lockRow";

const userId = crypto.randomUUID();
const lockToken = crypto.randomUUID();
const row = {
  databaseId: crypto.randomUUID(),
  tableId: crypto.randomUUID(),
  rowId: crypto.randomUUID(),
};
const link = {
  id: crypto.randomUUID(),
  type: "link",
  name: "Film",
  targetTableId: crypto.randomUUID(),
};
const title = { id: crypto.randomUUID(), type: "text", name: "Author" };
const visible = {
  id: row.rowId,
  values: { [title.id]: "Ada" },
  lock_user_id: userId,
  lock_expires_at: new Date(Date.now() + 60_000).toISOString(),
  can_write: true,
};
const raw = {
  lockToken,
  values: { ...visible.values, [link.id]: crypto.randomUUID() },
};

function setup(rows: unknown[] = [visible], columns = [title, link]) {
  const { supabase, builders } = database({
    visible_workspace_databases: {
      data: { organization_id: "workspace", revision: crypto.randomUUID() },
    },
    visible_database_tables: {
      data: { columns, own_rows_only: false, editors_read_only: false },
    },
    visible_database_rows: { data: rows },
  });
  const rpc = vi.fn().mockResolvedValue({ data: raw, error: null });
  const options = {
    userId,
    claims: [{ organization_id: "workspace", role: "editor" }],
    supabase,
    supabaseServiceRole: { rpc },
  } as unknown as DatabaseOptions;
  return { options, rpc, lookup: builders.visible_database_rows };
}

it.each([false, true])(
  "projects a lease through RLS using only the service token (renewal %s)",
  async (renew) => {
    const { options, lookup, rpc } = setup();
    options.notifyDatabaseChange = vi.fn();
    const result = await lockRow(renew ? { ...row, lockToken } : row, options);
    if (renew) expect(options.notifyDatabaseChange).not.toHaveBeenCalled();
    else
      expect(options.notifyDatabaseChange).toHaveBeenCalledExactlyOnceWith(
        row.databaseId,
      );
    expect(result).toEqual({ lockToken, values: visible.values });
    expect(rpc).toHaveBeenCalledWith(
      renew ? "renew_database_row_lock" : "change_database_row",
      expect.objectContaining({ p_row_id: row.rowId }),
    );
    expect(lookup.eq).toHaveBeenCalledWith("table_id", row.tableId);
    expect(lookup.eq).toHaveBeenCalledWith("id", row.rowId);
    expect(lookup.range).toHaveBeenCalledWith(0, 0);
  },
);

it("keeps a concurrently added link hidden even with a stale column definition", async () => {
  const { options } = setup([visible], [title]);
  expect(await lockRow(row, options)).toEqual({
    lockToken,
    values: visible.values,
  });
});

it.each([
  { reason: "hidden", rows: [] },
  {
    reason: "reassigned",
    rows: [{ ...visible, lock_user_id: crypto.randomUUID() }],
  },
  {
    reason: "expired",
    rows: [{ ...visible, lock_expires_at: new Date(0).toISOString() }],
  },
  { reason: "read-only", rows: [{ ...visible, can_write: false }] },
])(
  "releases the exact lease after the row becomes $reason",
  async ({ rows }) => {
    const { options, rpc } = setup(rows);
    options.notifyDatabaseChange = vi.fn();
    await expect(lockRow(row, options)).rejects.toThrow("DATABASE_CHANGED");
    expect(options.notifyDatabaseChange).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenLastCalledWith("change_database_row", {
      p_database_id: row.databaseId,
      p_table_id: row.tableId,
      p_row_id: row.rowId,
      p_token: lockToken,
      p_operation: "release",
      p_user_id: userId,
      p_workspace_admin: false,
    });
  },
);

it("never falls back to raw values after an RLS or cleanup failure", async () => {
  const { options, lookup, rpc } = setup();
  lookup.throwOnError.mockRejectedValue(new Error("reader failed"));
  rpc
    .mockResolvedValueOnce({ data: raw })
    .mockRejectedValueOnce(new Error("cleanup failed"));
  await expect(lockRow({ ...row, lockToken }, options)).rejects.toThrow(
    "DATABASE_CHANGED",
  );
  expect(rpc).toHaveBeenCalledTimes(2);
});

it("retains the original workspace administrator lease", async () => {
  const { options, lookup } = setup();
  options.claims = [{ organization_id: "workspace", role: "workspace-admin" }];
  expect(await lockRow(row, options)).toEqual(raw);
  expect(lookup.select).not.toHaveBeenCalled();
});
