import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "../packages/database/src/_shared/_types.ts";
import { deleteUser } from "../packages/database/src/user/deleteUser.ts";
import { deleteWorkspace } from "../packages/database/src/workspace/deleteWorkspace.ts";
import {
  removeStoragePrefix,
  storageCleanupSchema,
} from "../packages/database/src/storage/removeStoragePrefix.ts";

it("rejects self deletion before contacting Auth, including differently cased UUIDs", async () => {
  const remove = vi.fn().mockResolvedValue({ error: null });
  const actorId = "baed0000-0000-4000-8000-000000000001";
  const target = "baed0000-0000-4000-8000-000000000002";
  const context = {
    actorId,
    supabaseServiceRole: {
      auth: { admin: { deleteUser: remove } },
    } as unknown as SupabaseClient,
  };
  await expect(deleteUser(actorId.toUpperCase(), context)).rejects.toThrow(
    "CANNOT_DELETE_SELF",
  );
  expect(remove).not.toHaveBeenCalled();
  await deleteUser(target, context);
  expect(remove).toHaveBeenCalledWith(target);
  remove.mockResolvedValueOnce({ error: { message: "private details" } });
  await expect(deleteUser(target, context)).rejects.toThrow(
    "USER_DELETE_FAILED",
  );
});

it("deletes only the requested workspace and fails for missing rows and failed cascades", async () => {
  const query = {
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { id: "ws" } }),
  };
  const from = vi.fn(() => query);
  const context = {
    supabaseServiceRole: { from } as unknown as SupabaseClient,
  };
  await deleteWorkspace("ws", context);
  expect(from).toHaveBeenCalledWith("organizations");
  expect(query.delete).toHaveBeenCalledOnce();
  expect(query.eq).toHaveBeenCalledWith("id", "ws");
  expect(query.select).toHaveBeenCalledWith("id");
  for (const result of [
    { data: null },
    { error: { message: "private details" } },
  ]) {
    query.single.mockResolvedValueOnce(result);
    await expect(deleteWorkspace("ws", context)).rejects.toThrow(
      "WORKSPACE_DELETE_FAILED",
    );
  }
});

function storageFixture() {
  const rpc = vi.fn().mockResolvedValue({ data: [] });
  const remove = vi.fn().mockResolvedValue({ error: null });
  const from = vi.fn(() => ({ remove }));
  const controller = new AbortController();
  const options = {
    signal: controller.signal,
    supabase: { rpc, storage: { from } } as unknown as SupabaseClient,
  };
  return { controller, from, remove, rpc, options };
}

it("drains nested files through Storage without offsets that skip files", async () => {
  const { rpc, from, remove, options } = storageFixture();
  rpc
    .mockResolvedValueOnce({
      data: [
        { name: "ws/repo/report" },
        { name: "ws/repo/report.__xrag_content.mdc" },
      ],
    })
    .mockResolvedValueOnce({ data: [{ name: "ws/repo/next" }] });
  await removeStoragePrefix("database_files", "ws", options);
  expect(rpc).toHaveBeenCalledTimes(3);
  expect(rpc).toHaveBeenCalledWith("list_storage_cleanup_batch", {
    p_bucket: "database_files",
    p_root: "ws",
  });
  expect(from).toHaveBeenCalledWith("database_files");
  expect(remove.mock.calls).toEqual([
    [["ws/repo/report", "ws/repo/report.__xrag_content.mdc"]],
    [["ws/repo/next"]],
  ]);
});

it("fails closed on unsafe roots, unexpected results and a lost job lease", async () => {
  const { controller, rpc, remove, options } = storageFixture();
  for (const root of ["", ".", "..", "a/b", "a\\b"]) {
    await expect(
      removeStoragePrefix("database_files", root, options),
    ).rejects.toThrow();
  }
  expect(
    storageCleanupSchema.safeParse({ bucket: "model_images", root: "ws" })
      .success,
  ).toBe(false);
  expect(rpc).not.toHaveBeenCalled();
  rpc.mockResolvedValueOnce({ data: [{ name: "ws2/repo" }] });
  await expect(
    removeStoragePrefix("database_files", "ws", options),
  ).rejects.toThrow("STORAGE_CLEANUP_FAILED");
  rpc.mockImplementationOnce(async () => {
    controller.abort();
    return { data: [{ name: "ws/repo" }] };
  });
  await expect(
    removeStoragePrefix("database_files", "ws", options),
  ).rejects.toThrow();
  expect(remove).not.toHaveBeenCalled();
});

it("leaves retryable cleanup failures to the scheduler without looping on a partial batch", async () => {
  const { rpc, remove, options } = storageFixture();
  rpc.mockResolvedValueOnce({ error: { message: "private details" } });
  await expect(
    removeStoragePrefix("realtime_files", "chat", options),
  ).rejects.toThrow("STORAGE_CLEANUP_LIST_FAILED");
  rpc.mockResolvedValue({ data: [{ name: "chat/file" }] });
  remove.mockResolvedValueOnce({ error: { message: "private details" } });
  await expect(
    removeStoragePrefix("realtime_files", "chat", options),
  ).rejects.toThrow("STORAGE_CLEANUP_FAILED");
  await expect(
    removeStoragePrefix("realtime_files", "chat", options),
  ).rejects.toThrow("STORAGE_CLEANUP_FAILED");
  expect(remove).toHaveBeenCalledTimes(2);
});
