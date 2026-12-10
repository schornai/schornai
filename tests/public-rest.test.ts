import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
const io = vi.hoisted(() => ({
  auth: vi.fn(),
  execute: vi.fn(),
  revalidate: vi.fn(),
  stream: vi.fn(),
  available: true,
}));
vi.mock("../apps/web/lib/platformMcp/authenticate", () => ({
  authenticatePlatformMcp: io.auth,
}));
vi.mock("../apps/web/lib/rest/chatEvents", () => ({ chatEvents: io.stream }));
vi.mock("next/cache", () => ({ revalidatePath: io.revalidate }));
vi.mock("@schornio/aibox-realtime/server/getRealtimeServerToken", () => ({
  getRealtimeServerToken: () => "Worker test",
}));
vi.mock(
  "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider",
  () => ({ ServerRealtimeWebsocketProvider: class {} }),
);
vi.mock("@schornio/aibox-realtime/platform/tools", async () => {
  const { createPlatformTools } = await vi.importActual<
    typeof import("../packages/realtime/src/platform/tools")
  >("@schornio/aibox-realtime/platform/tools");
  const tools = createPlatformTools({
    claims: "admin",
    level: "admin",
  } as import("../packages/realtime/src/platform/registry").PlatformContext);
  return {
    createPlatformTools: () =>
      io.available
        ? tools.map((tool) => ({
            ...tool,
            execute: (input: unknown) => io.execute(tool.name, input),
          }))
        : [],
  };
});
import { restRequest } from "../apps/web/lib/rest/handleRequest";
import { restRoutes, matchRestRoute } from "../apps/web/lib/rest/routes";
import {
  registrationSchema,
  validateResource,
} from "../apps/web/lib/platformMcp/oauth";
import { GET as metadata } from "../apps/web/app/.well-known/oauth-protected-resource/[...path]/route";

const origin = "https://box.test";
function run(
  path: string,
  method = "GET",
  body?: unknown,
  extra: Record<string, string> = {},
) {
  const url = new URL(origin + "/api/v1/" + path);
  return restRequest(
    new Request(url, {
      method,
      headers: { "Content-Type": "application/json", ...extra },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    url.pathname.slice(8).split("/"),
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  io.available = true;
  io.execute.mockResolvedValue({});
  io.auth.mockResolvedValue({
    claims: [{ organization_id: "mine", role: "editor" }],
    level: "editor",
    clientOrigin: "https://client.test",
  });
});
describe("public REST resources", () => {
  it("uses a separate resource audience for discovery, registration and every access check", async () => {
    expect(() => validateResource(origin + "/api/v1", origin)).not.toThrow();
    expect(() =>
      validateResource("https://other.test/api/v1", origin),
    ).toThrow();
    const redirect = (uri: string) =>
      registrationSchema.safeParse({
        client_name: "Watch",
        redirect_uris: [uri],
      }).success;
    expect(redirect(origin + "/native/apple-callback")).toBe(true);
    expect(redirect("ai.schorn.watch:/oauth/callback")).toBe(false);
    const info = await metadata(new Request(origin), {
      params: Promise.resolve({ path: ["api", "v1"] }),
    });
    expect(await info.json()).toMatchObject({ resource: origin + "/api/v1" });
    io.auth.mockResolvedValueOnce(null);
    const res = await run("activities");
    expect(res.status).toBe(401);
    expect(res.headers.get("WWW-Authenticate")).toContain(
      "/oauth-protected-resource/api/v1",
    );
    expect(io.auth).toHaveBeenCalledWith(expect.anything(), origin + "/api/v1");
    expect(io.execute).not.toHaveBeenCalled();
  });
  it("publishes only catalogued methods and scopes CORS to the registered browser", async () => {
    expect((await run("accounts")).status).toBe(404);
    expect((await run("agents", "PUT")).headers.get("Allow")).toBe(
      "GET, POST, OPTIONS",
    );
    expect((await run("agents", "OPTIONS")).status).toBe(204);
    expect(
      (
        await run("agents", "GET", undefined, {
          Origin: "https://unrelated.test",
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await run("agents", "GET", undefined, { Origin: "https://client.test" })
      ).headers.get("Access-Control-Allow-Origin"),
    ).toBe("https://client.test");
    io.available = false;
    expect((await run("activities", "POST", {})).status).toBe(403);
    for (const route of restRoutes) {
      const parts = route.path
        .split("/")
        .map((part) => (part.startsWith(":") ? "id" : part));
      expect(
        matchRestRoute(parts).filter((x) => x.route.method === route.method),
      ).toHaveLength(1);
    }
    expect(matchRestRoute(["repositories", "a/b", "uploads"])).toEqual([]);
  });
  it("derives repository and activity storage from the URL; exposes signed capabilities on the instance origin", async () => {
    io.execute.mockResolvedValue({
      signedUrl:
        "http://private:8000/storage/v1/object/upload/sign/b/a?token=short",
      token: "internal",
    });
    let res = await run("agents/a/chats/b/uploads", "POST", {
      path: "file.txt",
    });
    expect(res.status).toBe(201);
    expect(io.execute).toHaveBeenCalledWith(
      "platform_activity_file_upload_url",
      {
        path: "file.txt",
        storage: { type: "activity", agentId: "a", activityId: "b" },
      },
    );
    expect(await res.json()).toEqual({
      url: origin + "/storage/v1/object/upload/sign/b/a?token=short",
    });
    io.execute.mockResolvedValue({
      url: "http://private/storage/v1/object/sign/b/a?token=short",
      expiresIn: 60,
    });
    res = await run("repositories/r/downloads?path=folder%2Fa");
    expect(await res.json()).toEqual({
      url: origin + "/storage/v1/object/sign/b/a?token=short",
      expiresIn: 60,
    });
    expect(io.execute).toHaveBeenLastCalledWith("platform_file_download", {
      repositoryId: "r",
      path: "folder/a",
    });
    await run("transcribers/t/transcriptions/b/files");
    expect(io.execute).toHaveBeenLastCalledWith("platform_files_list", {
      path: "",
      storage: {
        type: "activity-transcription",
        transcriberId: "t",
        activityId: "b",
      },
    });
    expect(
      (await run("repositories/r/uploads", "POST", { storage: {} })).status,
    ).toBe(400);
    expect(
      (
        await run("agents/a/chats/b/messages", "POST", {
          activityId: "different",
        })
      ).status,
    ).toBe(400);
    expect((await run("agents?arbitrary=1")).status).toBe(400);
    expect((await run("repositories/r/files?path=a&path=b")).status).toBe(400);
    io.execute.mockResolvedValue({ url: "https://internal/private" });
    expect((await run("repositories/r/downloads?path=a")).status).toBe(500);
  });
  it("returns favorites, annotates permitted repositories and handles writes as JSON", async () => {
    io.execute.mockResolvedValueOnce({
      favorites: [{ id: "a", type: "agent" }],
      version: "favorites-v2",
      showInSidebar: true,
    });
    expect(await (await run("favorites")).json()).toMatchObject({
      favorites: [{ id: "a", type: "agent" }],
    });
    io.execute.mockResolvedValueOnce([
      { id: "r", workspaceId: "mine" },
      { id: "s", workspaceId: "other" },
    ]);
    expect(await (await run("repositories")).json()).toMatchObject([
      { canUpload: true },
      { canUpload: false },
    ]);
    expect(
      (
        await run("agents/a/chats/b/voice-messages", "POST", {
          voice: { path: "clip.m4a" },
        })
      ).status,
    ).toBe(202);
    expect(io.revalidate).toHaveBeenCalledTimes(1);
    io.execute.mockResolvedValueOnce({
      status: "unavailable",
      reason: "transcriber_missing",
    });
    expect(
      (await run("agents/a/chats/b/voice-messages", "POST", {})).status,
    ).toBe(422);
    io.stream.mockResolvedValue(
      new Response("event: chat\n\n", {
        headers: { "Content-Type": "text/event-stream" },
      }),
    );
    expect(
      (await run("agents/a/chats/b/events")).headers.get("content-type"),
    ).toBe("text/event-stream");
  });
  it("limits bodies, validates content types and keeps private diagnostics out of responses", async () => {
    expect(
      (await run("activities", "POST", {}, { "Content-Type": "text/plain" }))
        .status,
    ).toBe(415);
    expect((await run("activities", "POST", [])).status).toBe(400);
    expect(
      (await run("activities", "POST", { label: "x".repeat(513 * 1024) }))
        .status,
    ).toBe(413);
    for (const [error, status] of [
      [new Error("NOT_AUTHORIZED"), 403],
      [new Error("NOT_FOUND"), 404],
      [new Error("CHAT_BUSY"), 409],
      [new z.ZodError([]), 400],
      [new Error("private diagnostic"), 500],
    ] as const) {
      io.execute.mockRejectedValueOnce(error);
      const res = await run("agents/a/chats/b/retry", "POST");
      expect(res.status).toBe(status);
      expect(await res.text()).not.toContain("private diagnostic");
    }
  });
});

it("binds entity IDs, strictly decodes numeric filters, and accepts only documented fields", async () => {
  await run("agents/existing", "PUT", { name: "Updated" });
  expect(io.execute).toHaveBeenLastCalledWith("platform_agent_update", {
    agent: { id: "existing", name: "Updated" },
  });
  expect(
    (await run("agents/existing", "PUT", { id: "different" })).status,
  ).toBe(400);
  await run("repositories/r/file-changes?limit=15");
  expect(io.execute).toHaveBeenLastCalledWith("platform_storage_changes", {
    repositoryId: "r",
    limit: 15,
  });
  for (const limit of ["1.5", "bad", "9007199254740992"])
    expect(
      (await run("repositories/r/file-changes?limit=" + limit)).status,
    ).toBe(400);
  expect((await run("agents/a/chats/b/events?limit=2")).status).toBe(400);
  expect((await run("activities?label=x", "POST")).status).toBe(400);
  expect((await run("agents/existing", "DELETE", {})).status).toBe(400);
  io.execute.mockResolvedValue(null);
  expect(await (await run("me/avatar")).json()).toBeNull();
  io.execute.mockResolvedValue({
    url: "http://storage/storage/v1/object/sign/user_avatars/user/a?token=signed",
    expiresIn: 60,
  });
  expect(await (await run("users/other/avatar")).json()).toEqual({
    url: origin + "/storage/v1/object/sign/user_avatars/user/a?token=signed",
    expiresIn: 60,
  });
  io.execute.mockResolvedValue({ url: "https://identity.test/me.png" });
  expect(await (await run("me/avatar")).json()).toEqual({
    url: "https://identity.test/me.png",
  });
});
