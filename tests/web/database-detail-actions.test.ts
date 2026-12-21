import "./client-setup";
import { vi, it, expect, beforeEach } from "vitest";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  journal,
  reviews,
  films,
} from "../../apps/web/stories/(main)/app/databases/[databaseId]/fixtures";
import Page from "../../apps/web/app/(main)/app/databases/[databaseId]/page";
import {
  GET,
  POST,
} from "../../apps/web/app/api/databases/[databaseId]/[tableId]/attachments/route";
import { addTable } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/addTable";
import { setTableRowAccess } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/setTableRowAccess";
import { saveColumn } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/saveColumn";
import { deleteColumn } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/deleteColumn";
import { addRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/addRow";
import { updateRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/updateRow";
import { deleteRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/deleteRow";
import { lockRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/lockRow";
import { releaseRow } from "../../apps/web/app/(main)/app/databases/[databaseId]/_actions/releaseRow";
const io = vi.hoisted(() => ({
  addTable: vi.fn(),
  setTableRowAccess: vi.fn(),
  saveColumn: vi.fn(),
  deleteColumn: vi.fn(),
  addRow: vi.fn(),
  updateRow: vi.fn(),
  deleteRow: vi.fn(),
  lockRow: vi.fn(),
  releaseRow: vi.fn(),
  uploadDatabaseAttachment: vi.fn(),
  downloadDatabaseAttachment: vi.fn(),
  getDatabase: vi.fn(),
  context: vi.fn(),
  claims: vi.fn(),
  preferences: vi.fn(),
}));
vi.mock("@schornio/aibox-package-database/database/addTable", () => ({
  addTable: io.addTable,
}));
vi.mock("@schornio/aibox-package-database/database/setTableRowAccess", () => ({
  setTableRowAccess: io.setTableRowAccess,
}));
vi.mock("@schornio/aibox-package-database/database/saveColumn", () => ({
  saveColumn: io.saveColumn,
}));
vi.mock("@schornio/aibox-package-database/database/deleteColumn", () => ({
  deleteColumn: io.deleteColumn,
}));
vi.mock("@schornio/aibox-package-database/database/addRow", () => ({
  addRow: io.addRow,
}));
vi.mock("@schornio/aibox-package-database/database/updateRow", () => ({
  updateRow: io.updateRow,
}));
vi.mock("@schornio/aibox-package-database/database/deleteRow", () => ({
  deleteRow: io.deleteRow,
}));
vi.mock("@schornio/aibox-package-database/database/lockRow", () => ({
  lockRow: io.lockRow,
}));
vi.mock("@schornio/aibox-package-database/database/releaseRow", () => ({
  releaseRow: io.releaseRow,
}));
vi.mock(
  "@schornio/aibox-package-database/database/uploadDatabaseAttachment",
  () => ({ uploadDatabaseAttachment: io.uploadDatabaseAttachment }),
);
vi.mock(
  "@schornio/aibox-package-database/database/downloadDatabaseAttachment",
  () => ({ downloadDatabaseAttachment: io.downloadDatabaseAttachment }),
);
vi.mock("@schornio/aibox-package-database/database/getDatabase", () => ({
  getDatabase: io.getDatabase,
}));
vi.mock("@/lib/supabase/createSupabaseServerClient", () => ({
  createSupabaseServerClient: async () => ({}),
}));
vi.mock("@/lib/groupSortView/model", () => ({
  getGroupSortViewPreferences: io.preferences,
}));
vi.mock("../../apps/web/app/_models/getDatabaseContext", () => ({
  getDatabaseContext: io.context,
}));
vi.mock("../../apps/web/app/_models/getWorkspaceClaims", () => ({
  getWorkspaceClaims: io.claims,
}));

const table = { databaseId: journal.id, tableId: films.id };
const row = { ...table, rowId: "00000000-0000-4000-8000-000000000001" };
const columnId = "00000000-0000-4000-8000-000000000002";
const expectedColumn = {
  id: columnId,
  name: "Original",
  type: "text" as const,
};
const lockToken = "00000000-0000-4000-8000-000000000003";
const auth = { userId: "editing-user", supabase: {}, supabaseServiceRole: {} };
const params = Promise.resolve(table);
beforeEach(() => {
  vi.clearAllMocks();
  io.getDatabase.mockResolvedValue(journal);
  io.context.mockResolvedValue(auth);
  io.saveColumn.mockResolvedValue({ id: columnId });
  io.deleteColumn.mockResolvedValue({ id: columnId });
  io.claims.mockResolvedValue({
    claims: [{ id: journal.workspaceId, claim: "editor" }],
  });
  vi.mocked(notFound).mockImplementation(() => {
    throw new Error("NOT_FOUND");
  });
});
it("loads only an authorized database, falling back to the first table and checking workspace access", async () => {
  const searchParams = Promise.resolve({ table: reviews.id });
  expect((await Page({ params, searchParams })).props).toMatchObject({
    tableId: reviews.id,
    canConfigure: false,
    canWrite: true,
  });
  expect(io.preferences).toHaveBeenCalledWith(
    `/app/databases/${journal.id}/${reviews.id}`,
  );
  io.claims.mockResolvedValueOnce({ claims: [], isAdmin: true });
  expect(
    (await Page({ params, searchParams: Promise.resolve({}) })).props,
  ).toMatchObject({ tableId: films.id, canConfigure: true, canWrite: true });
  io.claims.mockResolvedValueOnce({ claims: [] });
  await expect(Page({ params, searchParams })).rejects.toThrow("NOT_FOUND");
  io.getDatabase.mockRejectedValueOnce(new Error("not available"));
  await expect(Page({ params, searchParams })).rejects.toThrow("NOT_FOUND");
});
it("authorizes structure changes separately from row operations and refreshes the database", async () => {
  io.addTable.mockResolvedValue({ id: reviews.id });
  io.lockRow.mockResolvedValue({ lockToken, values: {} });
  const cases = [
    [
      "addTable",
      addTable,
      {
        databaseId: journal.id,
        name: "New",
        ownRowsOnly: true,
        editorsReadOnly: true,
      },
      "workspace",
    ],
    [
      "setTableRowAccess",
      setTableRowAccess,
      { ...table, ownRowsOnly: false },
      "workspace",
    ],
    [
      "saveColumn",
      saveColumn,
      { ...table, column: { name: "New", type: "text" } },
      "workspace",
    ],
    [
      "deleteColumn",
      deleteColumn,
      { ...table, columnId, expectedColumn },
      "workspace",
    ],
    ["addRow", addRow, { ...table, values: {} }, "editor"],
    ["lockRow", lockRow, { ...row, columnId }, "editor"],
    [
      "updateRow",
      updateRow,
      { ...row, lockToken, values: { [columnId]: "value" } },
      "editor",
    ],
    ["releaseRow", releaseRow, { ...row, lockToken }, "editor"],
    ["deleteRow", deleteRow, row, "editor"],
  ] as const;
  for (const [operation, action, input, level] of cases) {
    vi.mocked(revalidatePath).mockClear();
    const result = await action(input as never);
    expect(result?.serverError).toBeUndefined();
    expect(io.context).toHaveBeenLastCalledWith(
      { databaseId: journal.id },
      level,
    );
    expect(io[operation]).toHaveBeenCalledWith(
      operation === "lockRow" ? row : input,
      auth,
    );
    expect(revalidatePath).toHaveBeenCalledWith(`/app/databases/${journal.id}`);
  }
  expect(
    (await updateRow({ ...row, values: {} } as never))?.validationErrors,
  ).toBeTruthy();
  expect(io.updateRow).toHaveBeenCalledTimes(1);
  io.context.mockRejectedValueOnce(new Error("secret"));
  expect((await deleteRow(row))?.serverError).toBe("INTERNAL_SERVER_ERROR");
  expect(io.deleteRow).toHaveBeenCalledTimes(1);
});
it("passes just the requested access changes, including explicit false", async () => {
  for (const patch of [
    { editorsReadOnly: true },
    { editorsReadOnly: false, ownRowsOnly: true },
  ]) {
    const request = { ...table, ...patch };
    const result = await setTableRowAccess(request);
    expect(result?.serverError).toBeUndefined();
    expect(io.context).toHaveBeenLastCalledWith(
      { databaseId: journal.id },
      "workspace",
    );
    expect(io.setTableRowAccess).toHaveBeenLastCalledWith(request, auth);
    expect(revalidatePath).toHaveBeenCalledWith(`/app/databases/${journal.id}`);
  }
});
it("rejects malformed or unauthorized row access changes without touching the table", async () => {
  const invalid = await setTableRowAccess({
    ...table,
    ownRowsOnly: "false",
  } as never);
  expect(invalid?.validationErrors).toBeTruthy();
  expect((await setTableRowAccess(table))?.validationErrors).toBeTruthy();
  expect(
    (await setTableRowAccess({ ...table, editorsReadOnly: 0 } as never))
      ?.validationErrors,
  ).toBeTruthy();
  expect(io.context).not.toHaveBeenCalled();
  io.context.mockRejectedValueOnce(new Error("private"));
  const denied = await setTableRowAccess({ ...table, ownRowsOnly: false });
  expect(denied?.serverError).toBe("INTERNAL_SERVER_ERROR");
  expect(io.setTableRowAccess).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});
it("renews an existing lease without revalidating the whole page", async () => {
  vi.mocked(revalidatePath).mockClear();
  io.lockRow.mockResolvedValueOnce({ lockToken, values: {} });
  expect(
    (await lockRow({ ...row, columnId, lockToken }))?.data?.lockToken,
  ).toBe(lockToken);
  expect(io.lockRow).toHaveBeenCalledWith({ ...row, lockToken }, auth);
  expect(revalidatePath).not.toHaveBeenCalled();
});
it("reports column conflicts while keeping unexpected errors private", async () => {
  const update = {
    ...table,
    column: { ...expectedColumn, name: "Draft" },
    expectedColumn,
  };
  const remove = { ...table, columnId, expectedColumn };
  for (const [operation, run] of [
    [io.saveColumn, () => saveColumn(update)],
    [io.deleteColumn, () => deleteColumn(remove)],
  ] as const) {
    operation.mockRejectedValueOnce(new Error("DATABASE_CHANGED"));
    expect((await run())?.validationErrors).toMatchObject({
      expectedColumn: { _errors: ["DATABASE_CHANGED"] },
    });
    operation.mockRejectedValueOnce(new Error("private"));
    expect((await run())?.serverError).toBe("INTERNAL_SERVER_ERROR");
  }
  expect(revalidatePath).not.toHaveBeenCalled();
});
it("returns only the requested date and time from the same row lock", async () => {
  const timeColumnId = "00000000-0000-4000-8000-000000000004";
  const input = { ...row, columnId, timeColumnId };
  const values = {
    [columnId]: "2026-03-30",
    [timeColumnId]: "00:00",
    other: "unrelated",
  };
  io.lockRow.mockResolvedValueOnce({ lockToken, values });
  expect((await lockRow(input))?.data).toEqual({
    lockToken,
    value: "2026-03-30",
    timeValue: "00:00",
  });
  expect(io.lockRow).toHaveBeenCalledExactlyOnceWith(row, auth);

  io.lockRow.mockResolvedValueOnce({ lockToken, values: {} });
  expect((await lockRow(input))?.data).toEqual({
    lockToken,
    value: null,
    timeValue: null,
  });
  io.lockRow.mockResolvedValueOnce({ lockToken, values });
  expect((await lockRow({ ...row, columnId }))?.data).toStrictEqual({
    lockToken,
    value: "2026-03-30",
  });
  expect(
    (await lockRow({ ...input, timeColumnId: "invalid" }))?.validationErrors,
  ).toBeTruthy();
  expect(io.lockRow).toHaveBeenCalledTimes(3);
});
const url =
  "http://localhost/api/databases/" +
  journal.id +
  "/" +
  films.id +
  "/attachments";
it("streams a download with attachment disposition and conceals inaccessible paths", async () => {
  const request = new Request(url + "?path=private");
  io.downloadDatabaseAttachment.mockResolvedValue(new Blob(["content"]));
  const response = await GET(request, { params });
  expect(io.context).toHaveBeenCalledWith({ databaseId: journal.id }, "user");
  expect(io.downloadDatabaseAttachment).toHaveBeenCalledWith(
    { ...table, path: "private" },
    auth,
  );
  expect(response.headers.get("content-disposition")).toBe("attachment");
  expect(response.headers.get("content-type")).toBe("application/octet-stream");
  expect(await response.text()).toBe("content");
  io.context.mockRejectedValueOnce(new Error("secret"));
  const failure = await GET(request, { params });
  expect(failure.status).toBe(404);
  expect(await failure.text()).toBe("errorDownload");
});
it("permits only size-bounded binary uploads for an authorized table and column", async () => {
  const headers = {
    "x-database-column": columnId,
    "content-length": "4",
    "content-type": "image/png",
  };
  const post = (extra: Record<string, string>) =>
    POST(
      new Request(url + "?name=file.png", {
        body: "file",
        method: "POST",
        headers: { ...headers, ...extra },
      }),
      { params },
    );
  io.uploadDatabaseAttachment.mockResolvedValue({ path: "new" });
  expect((await post({ "content-length": "22000000" })).status).toBe(413);
  expect((await post({ "content-length": "8" })).status).toBe(400);
  expect((await post({ "x-database-column": "" })).status).toBe(400);
  expect(io.uploadDatabaseAttachment).not.toHaveBeenCalled();
  expect(await (await post({})).json()).toEqual({ path: "new" });
  expect(io.context).toHaveBeenCalledWith({ databaseId: journal.id }, "editor");
  expect(io.uploadDatabaseAttachment).toHaveBeenCalledWith(
    {
      ...table,
      columnId,
      file: expect.objectContaining({
        type: "image/png",
        name: "file.png",
        size: 4,
      }),
    },
    auth,
  );
});
