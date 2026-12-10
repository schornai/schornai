import { beforeEach, describe, expect, it, vi } from "vitest";
import * as endpoint from "../apps/web/app/api/v1/[...path]/route";
import { platformMcpHandler } from "../apps/web/lib/platformMcp/handleRequest";
import {
  platformAccessLevels,
  type PlatformAccessLevel,
} from "../packages/database/src/mcp/platformAccess";
import { createPlatformTools } from "../packages/realtime/src/platform/tools";
import type { PlatformContext } from "../packages/realtime/src/platform/registry";
import { restRoutes } from "../apps/web/lib/rest/routes";

const db = vi.hoisted(() => ({
  auth: vi.fn(),
  connections: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  models: vi.fn(),
  read: vi.fn(),
}));
vi.mock("../apps/web/lib/platformMcp/authenticate", () => ({
  authenticatePlatformMcp: db.auth,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@schornio/aibox-realtime/server/getRealtimeServerToken", () => ({
  getRealtimeServerToken: () => "Worker test",
}));
vi.mock(
  "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider",
  () => ({ ServerRealtimeWebsocketProvider: class {} }),
);
vi.mock("@schornio/aibox-database/connections/listConnections", () => ({
  listConnections: db.connections,
}));
vi.mock("@schornio/aibox-database/connections/deleteConnection", () => ({
  deleteConnection: db.remove,
}));
vi.mock(
  "@schornio/aibox-database/workspace/updateWorkspaceDescription",
  () => ({ updateWorkspaceDescription: db.update }),
);
vi.mock("@schornio/aibox-database/aiModel/getAIModels", () => ({
  getAIModels: db.models,
}));
vi.mock("@schornio/aibox-database/workspace/getWorkspaceById", () => ({
  getWorkspaceById: db.read,
}));

const origin = "https://box.test";
const caller = {
  userId: "user",
  supabase: { kind: "scoped" },
  supabaseServiceRole: { kind: "service" },
};
const claims = [
  { organization_id: "one", role: "workspace-admin" },
  { organization_id: "two", role: "user" },
];
const id = "11111111-1111-4111-8111-111111111111";
function grant(level: PlatformAccessLevel, roles: unknown = claims) {
  db.auth.mockResolvedValue({ ...caller, level, claims: roles });
}
const handleMcp = platformMcpHandler();
async function mcp(name: string, input: Record<string, unknown> = {}) {
  const response = await handleMcp(
    new Request(origin + "/mcp", {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
        "MCP-Protocol-Version": "2025-11-25",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: input },
      }),
    }),
  );
  return (await response.json()).result;
}
function rest(
  pathname: string,
  method: "GET" | "PATCH" | "DELETE" = "GET",
  input?: Record<string, unknown>,
) {
  const url = new URL(origin + "/api/v1/" + pathname);
  const path = url.pathname.slice("/api/v1/".length).split("/");
  return endpoint[method](
    new Request(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: input ? JSON.stringify(input) : undefined,
    }),
    { params: Promise.resolve({ path }) },
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  grant("workspace");
});
describe("MCP and REST authorization at the transport boundary", () => {
  it("exposes connection choices at the editor screen's required role and reserves deletion for global administration", async () => {
    db.connections.mockResolvedValue([{ id, name: "Shared" }]);
    for (const level of ["user", "editor", "workspace", "admin"] as const) {
      grant(level, level === "admin" ? "admin" : claims);
      const allowed = level === "workspace" || level === "admin";
      expect((await rest("connections")).status).toBe(allowed ? 200 : 403);
      expect(Boolean((await mcp("platform_connections_list")).isError)).toBe(
        !allowed,
      );
      expect((await rest("connections/" + id, "DELETE")).status).toBe(
        level === "admin" ? 200 : 403,
      );
      expect(
        Boolean((await mcp("platform_connection_delete", { id })).isError),
      ).toBe(level !== "admin");
    }
    expect(db.remove).toHaveBeenCalledTimes(2);
    expect(db.remove).toHaveBeenCalledWith(id, {
      supabase: caller.supabaseServiceRole,
    });
  });
  it("requires the workspace role on the actual target and fails before a privileged write", async () => {
    const change = { name: "Name", description: "Description" };
    for (const workspaceId of ["one", "two", "outside"]) {
      const allowed = workspaceId === "one";
      expect(
        (await rest("workspaces/" + workspaceId, "PATCH", change)).status,
      ).toBe(allowed ? 200 : 403);
      expect(
        Boolean(
          (await mcp("platform_workspace_update", { workspaceId, ...change }))
            .isError,
        ),
      ).toBe(!allowed);
    }
    expect(
      (await rest("workspaces/two", "PATCH", { ...change, workspaceId: "one" }))
        .status,
    ).toBe(400);
    expect(db.update).toHaveBeenCalledTimes(2);
    expect(db.update).toHaveBeenCalledWith("one", change, {
      supabaseServiceRole: caller.supabaseServiceRole,
    });
    const scoped = await rest("workspaces/outside");
    expect(scoped.status).toBe(403);
    expect(db.read).not.toHaveBeenCalled();
  });
  it("enforces input-dependent privileges and removes secret connection fields at every access level", async () => {
    db.models.mockResolvedValue([
      {
        id: "model",
        type: "external_llm_v1",
        config: {
          provider: "openai-compatible",
          modelId: "llm",
          contextSize: 8192,
          baseUrl: "https://upstream.test",
          headers: { Authorization: "secret" },
        },
      },
    ]);
    grant("user", "admin");
    expect((await rest("models?includeConnectionDetails=true")).status).toBe(
      403,
    );
    expect(
      (await mcp("platform_models_list", { includeConnectionDetails: true }))
        .isError,
    ).toBe(true);
    expect(db.models).not.toHaveBeenCalled();
    const redacted = await (
      await rest("models?includeConnectionDetails=false")
    ).json();
    expect(redacted[0].config).toEqual({ contextSize: 8192 });
    expect(
      JSON.parse((await mcp("platform_models_list")).content[0].text),
    ).toEqual(redacted);
    expect((await rest("models?includeConnectionDetails=1")).status).toBe(400);
    grant("admin", "admin");
    const details = await (
      await rest("models?includeConnectionDetails=true")
    ).json();
    expect(details[0].config.baseUrl).toBe("https://upstream.test");
    expect(JSON.stringify(details)).not.toContain("secret");
    expect(
      JSON.parse(
        (await mcp("platform_models_list", { includeConnectionDetails: true }))
          .content[0].text,
      ),
    ).toEqual(details);
  });
});

it("rejects every operation above each consent ceiling before reading or mutating a resource", async () => {
  const catalog = createPlatformTools({
    claims: "admin",
    level: "admin",
  } as PlatformContext);
  for (const level of ["user", "editor", "workspace"] as const) {
    grant(level, "admin");
    for (const route of restRoutes) {
      const tool = catalog.find((t) => t.name === route.operation);
      if (
        !tool ||
        platformAccessLevels.indexOf(tool.level) <=
          platformAccessLevels.indexOf(level)
      )
        continue;
      const path = route.path
        .split("/")
        .map((segment) => (segment.startsWith(":") ? id : segment));
      const response = await endpoint[route.method](
        new Request(origin + "/api/v1/" + path.join("/"), {
          method: route.method,
        }),
        { params: Promise.resolve({ path }) },
      );
      expect(
        response.status,
        route.method + " " + route.path + " with " + level,
      ).toBe(403);
      expect(await response.json()).toEqual({ error: "insufficient_scope" });
    }
  }
  for (const operation of [
    db.connections,
    db.remove,
    db.update,
    db.read,
    db.models,
  ])
    expect(operation).not.toHaveBeenCalled();
});
