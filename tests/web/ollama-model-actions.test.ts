import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authorize: vi.fn(),
  manage: vi.fn(),
  invalidate: vi.fn(),
}));
vi.mock("@/lib/serverActionClient", () => ({
  serverActionClient: {
    inputSchema: (schema: any) => ({
      action: (handler: any) => async (input: unknown) =>
        handler({ parsedInput: schema.parse(input) }),
    }),
  },
}));
vi.mock("@/lib/supabase/saveCreateSupabaseServiceRoleClient", () => ({
  saveCreateSupabaseServiceRoleClient: mocks.authorize,
}));
vi.mock("@schornio/aibox-realtime/server/manageLocalModels", () => ({
  manageLocalModels: mocks.manage,
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.invalidate }));

import { refreshOllamaModels } from "../../apps/web/app/(settings)/models/_actions/refreshOllamaModels";
import { deleteOllamaModel } from "../../apps/web/app/(settings)/models/_actions/deleteOllamaModel";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.authorize.mockResolvedValue({});
});

it.each([
  {
    operation: "refresh-local-models",
    run: () => refreshOllamaModels({}),
    payload: {},
  },
  {
    operation: "delete-local-model",
    run: () => deleteOllamaModel({ id: "model", digest: "expected" }),
    payload: { id: "model", digest: "expected" },
  },
])(
  "authorizes $operation before dispatch and refreshes the UI after an attempt",
  async ({ operation, run, payload }) => {
    mocks.authorize.mockRejectedValueOnce(new Error("NOT_AUTHORIZED"));
    await expect(run()).rejects.toThrow("NOT_AUTHORIZED");
    expect(mocks.manage).not.toHaveBeenCalled();
    expect(mocks.invalidate).not.toHaveBeenCalled();
    mocks.manage.mockRejectedValueOnce(new Error("OFFLINE"));
    await expect(run()).rejects.toThrow("OFFLINE");
    expect(mocks.invalidate).toHaveBeenCalledExactlyOnceWith("/", "layout");
    await run();
    expect(mocks.manage).toHaveBeenLastCalledWith({
      action: operation,
      ...payload,
    });
    expect(mocks.invalidate).toHaveBeenCalledTimes(2);
  },
);

it("rejects unconfirmed deletions and caller-provided endpoints", async () => {
  await expect(
    deleteOllamaModel({ id: "model", digest: "" }),
  ).rejects.toThrow();
  await expect(
    refreshOllamaModels({ url: "https://other.invalid" } as never),
  ).rejects.toThrow();
  expect(mocks.authorize).not.toHaveBeenCalled();
  expect(mocks.manage).not.toHaveBeenCalled();
});
