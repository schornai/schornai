import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Doc } from "yjs";
import type { PlatformContext } from "../packages/realtime/src/platform/registry";
const io = vi.hoisted(() => ({
  authorize: vi.fn(),
  auth: vi.fn(),
  sync: vi.fn(),
  dispose: vi.fn(),
  document: undefined as Doc | undefined,
}));
vi.mock("@schornio/aibox-realtime/platform/authorizePlatformChat", () => ({
  authorizePlatformChat: io.authorize,
}));
vi.mock("../apps/web/lib/platformMcp/authenticate", () => ({
  authenticatePlatformMcp: io.auth,
}));
vi.mock("@schornio/aibox-realtime/server/ServerRealtimeProvider", () => ({
  ServerRealtimeProvider: class {
    document = io.document;
    waitForSynced = io.sync;
    [Symbol.asyncDispose] = io.dispose;
  },
}));
import { chatEvents } from "../apps/web/lib/rest/chatEvents";
const ids = {
  agentId: "agent",
  activityId: "c07c14d3-7281-4dca-af99-aef43775614e",
};
const resource = "https://box.test/api/v1",
  ctx = { userId: "user" } as PlatformContext;
beforeEach(() => {
  vi.clearAllMocks();
  io.document = new Doc();
  io.auth.mockResolvedValue(ctx);
  io.authorize.mockResolvedValue("chat");
  io.sync.mockResolvedValue(undefined);
  io.dispose.mockResolvedValue(undefined);
});
afterEach(() => io.document?.destroy());
it("streams current Yjs content on connection, updates and reconnect, and closes on revocation", async () => {
  const request = new Request(resource);
  const connect = () => chatEvents(request, resource, ctx, ids);
  const res = await connect();
  expect(res.headers.get("X-Accel-Buffering")).toBe("no");
  const reader = res.body!.getReader();
  const read = async () =>
    new TextDecoder().decode((await reader.read()).value);
  expect(await read()).toContain('"messages":[]');
  io.document!.getArray("messages").push([
    { id: "first", role: "assistant", parts: [{ type: "text", text: "Live" }] },
  ]);
  io.document!.getMap("state").set("type", "generating");
  expect(await read()).toContain('"state":{"type":"generating"}');
  expect(io.auth).toHaveBeenCalledTimes(2);
  await reader.cancel();
  expect(io.dispose).toHaveBeenCalledTimes(1);
  const next = (await connect()).body!.getReader();
  expect(new TextDecoder().decode((await next.read()).value)).toContain(
    '"text":"Live"',
  );
  io.auth.mockResolvedValueOnce(null);
  io.document!.getMap("state").set("type", "error");
  expect((await next.read()).done).toBe(true);
  expect(io.dispose).toHaveBeenCalledTimes(2);
});
it("denies before subscribing and disposes unsynced or disconnected providers", async () => {
  const abort = new AbortController(),
    req = new Request(resource, { signal: abort.signal });
  io.authorize.mockRejectedValueOnce(Error("NOT_AUTHORIZED"));
  await expect(chatEvents(req, resource, ctx, ids)).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
  expect(io.sync).not.toHaveBeenCalled();
  io.sync.mockRejectedValueOnce(Error("unavailable"));
  await expect(chatEvents(req, resource, ctx, ids)).rejects.toThrow(
    "unavailable",
  );
  expect(io.dispose).toHaveBeenCalledOnce();
  const reader = (await chatEvents(req, resource, ctx, ids)).body!.getReader();
  await reader.read();
  abort.abort();
  expect((await reader.read()).done).toBe(true);
  expect(io.dispose).toHaveBeenCalledTimes(2);
});
