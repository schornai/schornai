import { beforeEach, expect, it, vi } from "vitest";
import { storageHistory } from "../../apps/web/app/_actions/storageHistory";
import { storageRestore } from "../../apps/web/app/_actions/storageRestore";

const state = vi.hoisted(() => ({
  list: vi.fn(),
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
    expect(await storageRestore({ ...input, id })).toEqual({
      serverError: "INTERNAL_SERVER_ERROR",
    });
  }
  expect(
    (await storageRestore({ storage, path, id: "invalid" }))?.validationErrors,
  ).toBeTruthy();
  expect(state.list).not.toHaveBeenCalled();
  expect(state.restore).not.toHaveBeenCalled();
  expect(state.createServiceClient).not.toHaveBeenCalled();
});
