import { beforeEach, expect, it, vi } from "vitest";
import { storageHistory } from "../../apps/web/app/_actions/storageHistory";
import { storageCompareVersions } from "../../apps/web/app/_actions/storageCompareVersions";
import { storageRestore } from "../../apps/web/app/_actions/storageRestore";

const state = vi.hoisted(() => ({
  list: vi.fn(),
  compare: vi.fn(),
  restore: vi.fn(),
  revalidate: vi.fn(),
  createServiceClient: vi.fn(),
  supabase: { auth: {} },
}));
vi.mock("@/lib/supabase/createSupabaseServerClient", () => ({
  createSupabaseServerClient: async () => state.supabase,
}));
vi.mock("@/lib/supabase/createSupabaseServiceRoleClient", () => ({
  createSupabaseServiceRoleClient: state.createServiceClient,
}));
vi.mock("@schornio/aibox-realtime/server/getRealtimeServerToken", () => ({
  getRealtimeServerToken: () => "server-token",
}));
vi.mock(
  "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider",
  () => ({
    ServerRealtimeWebsocketProvider: class {},
  }),
);
vi.mock("@schornio/aibox-package-database/storage/listStorageHistory", () => ({
  listStorageHistory: state.list,
}));
vi.mock(
  "@schornio/aibox-package-database/storage/compareStorageVersions",
  () => ({
    compareStorageVersions: state.compare,
  }),
);
vi.mock(
  "@schornio/aibox-realtime/documents/storage/restoreStorageHistory",
  () => ({
    restoreStorageHistory: state.restore,
  }),
);
vi.mock("next/cache", () => ({ revalidatePath: state.revalidate }));

const storage = {
  type: "documentRepository",
  documentRepositoryId: "repo",
  workspaceId: "workspace",
} as const;
const path = "invoices/file.txt";
const id = "46feb429-7110-4e84-a961-5cc8d5c12230";
const selection = { fromId: id, toId: "bc01d156-bc5a-45b7-96f6-fa891a817252" };
beforeEach(() => {
  vi.resetAllMocks();
  state.list.mockResolvedValue([{ path, id }]);
  state.restore.mockResolvedValue({ path });
});

it.each([undefined, path])(
  "loads trash or history with user credentials and a deferred service client for %s",
  async (file) => {
    expect(await storageHistory({ storage, path: file })).toEqual({
      data: { entries: [{ path, id }] },
    });
    expect(state.list).toHaveBeenCalledWith(storage, {
      path: file,
      supabase: state.supabase,
      createServiceClient: state.createServiceClient,
    });
    expect(state.createServiceClient).not.toHaveBeenCalled();
  },
);

it("compares public version handles as a read without opening the service client or revalidating", async () => {
  const comparison = { kind: "source", before: "before", after: "after" };
  const currentCreatedAtISO = "2026-12-18T12:34:56.123456+00:00";
  state.compare.mockResolvedValueOnce(comparison);
  expect(
    await storageCompareVersions({
      storage,
      path: "/" + path,
      ...selection,
      currentCreatedAtISO,
    }),
  ).toEqual({ data: comparison });
  expect(state.compare).toHaveBeenCalledWith(storage, {
    path,
    ...selection,
    currentCreatedAtISO,
    supabase: state.supabase,
    createServiceClient: state.createServiceClient,
  });
  expect(state.createServiceClient).not.toHaveBeenCalled();
  expect(state.restore).not.toHaveBeenCalled();
  expect(state.revalidate).not.toHaveBeenCalled();
});

it("keeps comparison failures sanitized and supports two archived versions", async () => {
  state.compare
    .mockResolvedValueOnce({ kind: "stale" })
    .mockRejectedValueOnce(new Error("private object id"));
  const input = { storage, path, ...selection };
  expect(await storageCompareVersions(input)).toEqual({
    data: { kind: "stale" },
  });
  expect(await storageCompareVersions(input)).toEqual({
    serverError: "INTERNAL_SERVER_ERROR",
  });
});

it("normalizes the path and revalidates the file view after restoring", async () => {
  expect(await storageRestore({ storage, id, path: "/" + path })).toEqual({
    data: { path },
  });
  expect(state.restore).toHaveBeenCalledWith(
    storage,
    expect.objectContaining({
      id,
      path,
      supabase: state.supabase,
      serverToken: "server-token",
      createServiceClient: state.createServiceClient,
    }),
  );
  expect(state.revalidate).toHaveBeenCalledWith(
    "/app/documents/[documentRepositoryId]/files/[[...path]]",
    "page",
  );
});

it("returns a recoverable conflict and sanitizes unexpected failures without invalidation", async () => {
  state.restore
    .mockResolvedValueOnce({ path, conflict: true })
    .mockRejectedValueOnce(new Error("private object id"));
  const input = { storage, id, path };
  expect(await storageRestore(input)).toEqual({
    data: { path, conflict: true },
  });
  expect(await storageRestore(input)).toEqual({
    serverError: "INTERNAL_SERVER_ERROR",
  });
  expect(state.revalidate).not.toHaveBeenCalled();
});

it("rejects activities, unsafe paths and invalid ids before calling privileged operations", async () => {
  const activity = { type: "activity", agentId: "a", activityId: "b" } as const;
  for (const input of [
    { storage: activity, path },
    { storage, path: "../other" },
    { storage, path: "" },
  ]) {
    expect(await storageHistory(input)).toEqual({
      serverError: "INTERNAL_SERVER_ERROR",
    });
    expect(await storageCompareVersions({ ...input, ...selection })).toEqual({
      serverError: "INTERNAL_SERVER_ERROR",
    });
    expect(await storageRestore({ ...input, id })).toEqual({
      serverError: "INTERNAL_SERVER_ERROR",
    });
  }
  expect(
    (await storageRestore({ storage, path, id: "invalid" }))?.validationErrors,
  ).toBeTruthy();
  for (const invalid of [
    { fromId: "invalid" },
    { toId: "invalid" },
    { currentCreatedAtISO: "invalid" },
  ]) {
    expect(
      (
        await storageCompareVersions({
          storage,
          path,
          ...selection,
          ...invalid,
        })
      )?.validationErrors,
    ).toBeTruthy();
  }
  expect(state.compare).not.toHaveBeenCalled();
  expect(state.list).not.toHaveBeenCalled();
  expect(state.restore).not.toHaveBeenCalled();
  expect(state.createServiceClient).not.toHaveBeenCalled();
});
