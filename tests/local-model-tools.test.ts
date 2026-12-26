import { beforeEach, expect, it, vi } from "vitest";
import { createPlatformTools } from "../packages/realtime/src/platform/tools.ts";
import { platformAgentApprovals } from "../packages/realtime/src/platform/agentTools.ts";
import type { PlatformContext } from "../packages/realtime/src/platform/registry.ts";

const io = vi.hoisted(() => ({
  manage: vi.fn(),
  status: vi.fn(),
  usage: vi.fn(),
}));
vi.mock("../packages/realtime/src/server/manageLocalModels.ts", () => ({
  manageLocalModels: io.manage,
}));
vi.mock("@schornio/aibox-database/aiModel/getLocalModelStatus", () => ({
  getLocalModelStatus: io.status,
}));
vi.mock("@schornio/aibox-database/aiModel/getModelUsage", () => ({
  getModelUsage: io.usage,
}));

const refresh = "platform_local_models_refresh";
const usage = "platform_local_model_usage";
const remove = "platform_local_model_delete";
const confirmed = { id: "model", digest: "current", confirm: true };
const workspaceAdmin: PlatformContext["claims"] = [
  { organization_id: "workspace", role: "workspace-admin" },
];

function context(): PlatformContext {
  const data = ["available", "offline", "unsupported", "missing"].map(
    (availability) => ({
      id: availability,
      type: "ollama_llm_v1",
      config: {
        availability,
        ollamaIdentifier: availability + ":latest",
        digest: "current",
      },
    }),
  );
  return {
    userId: "admin",
    claims: "admin",
    level: "admin",
    supabase: {
      from: (table: string) => {
        expect(table).toBe("ai_models");
        return { select: () => ({ throwOnError: async () => ({ data }) }) };
      },
    } as unknown as PlatformContext["supabase"],
    supabaseServiceRole: {} as PlatformContext["supabaseServiceRole"],
    websocketProvider: {} as PlatformContext["websocketProvider"],
    serverToken: "Worker test",
  };
}
function tool(c: PlatformContext, name: string) {
  const definition = createPlatformTools(c).find((tool) => tool.name === name);
  expect(definition, name).toBeDefined();
  return definition!;
}
beforeEach(() => vi.resetAllMocks());

it("refreshes the configured runtime and returns its updated status only", async () => {
  const c = context();
  const status = {
    enabled: true,
    offline: false,
    warning: { kind: "older", bundled: "2", current: "1" },
  };
  io.status.mockResolvedValue(status);
  const operation = tool(c, refresh);
  expect(operation).toMatchObject({ level: "admin", readOnly: false });
  await expect(
    operation.execute({ url: "https://other.invalid" }),
  ).rejects.toThrow();
  await expect(operation.execute({})).resolves.toEqual(status);
  expect(io.manage).toHaveBeenCalledExactlyOnceWith(
    { action: "refresh-local-models" },
    c,
  );
  expect(io.status).toHaveBeenCalledExactlyOnceWith({
    supabase: c.supabaseServiceRole,
  });
  expect(io.manage).toHaveBeenCalledBefore(io.status);
});

it("previews agents and document indexes without calling the runtime", async () => {
  const c = context();
  const affected = { agents: ["Support"], indexes: ["Handbook"] };
  io.usage.mockResolvedValue(affected);
  const operation = tool(c, usage);
  expect(operation).toMatchObject({ level: "admin", readOnly: true });
  await expect(operation.execute({ id: "model" })).resolves.toEqual(affected);
  expect(io.usage).toHaveBeenCalledExactlyOnceWith("model", {
    supabase: c.supabaseServiceRole,
  });
  expect(io.manage).not.toHaveBeenCalled();
});

it("requires explicit confirmation and a non-empty ID and digest for physical deletion", async () => {
  const c = context();
  const operation = tool(c, remove);
  expect(operation).toMatchObject({ level: "admin", readOnly: false });
  for (const input of [
    { id: "model", digest: "current" },
    { ...confirmed, confirm: false },
    { ...confirmed, id: "" },
    { ...confirmed, digest: "" },
    { ...confirmed, url: "https://other.invalid" },
  ])
    await expect(operation.execute(input)).rejects.toThrow();
  expect(io.manage).not.toHaveBeenCalled();
  await expect(operation.execute(confirmed)).resolves.toEqual({ id: "model" });
  expect(io.manage).toHaveBeenCalledExactlyOnceWith(
    { action: "delete-local-model", id: "model", digest: "current" },
    c,
  );
});

it.each([
  [refresh, {}],
  [usage, { id: "model" }],
  [remove, confirmed],
] as const)(
  "hides %s below the global admin ceiling and rechecks permissions on invocation",
  async (name, input) => {
    const c = context();
    const operation = tool(c, name);
    c.level = "workspace";
    expect(createPlatformTools(c).some((tool) => tool.name === name)).toBe(
      false,
    );
    await expect(operation.execute(input)).rejects.toThrow("NOT_AUTHORIZED");
    c.level = "admin";
    c.claims = workspaceAdmin;
    expect(createPlatformTools(c).some((tool) => tool.name === name)).toBe(
      false,
    );
    await expect(operation.execute(input)).rejects.toThrow("NOT_AUTHORIZED");
    expect(io.manage).not.toHaveBeenCalled();
    expect(io.usage).not.toHaveBeenCalled();
  },
);

it("requires a human decision even if an agent sends confirm=true with automatic admin permissions", async () => {
  const c = context();
  c.approvals = {
    user: "auto",
    editor: "auto",
    workspace: "auto",
    admin: "auto",
  };
  const definitions = createPlatformTools(c);
  const rules = platformAgentApprovals(definitions);
  const approval = (name: string) => {
    const rule = rules[name];
    return typeof rule === "function" ? rule(confirmed, {} as never) : rule;
  };
  expect(approval(remove)).toBe("user-approval");
  expect(approval(refresh)).toBe("approved");
  expect(approval(usage)).toBe("approved");
  c.approvals.admin = "off";
  expect(approval(remove)).toBe("denied");
  await expect(
    definitions.find((tool) => tool.name === remove)!.execute(confirmed),
  ).rejects.toThrow("PLATFORM_TOOL_DISABLED");
  expect(io.manage).not.toHaveBeenCalled();
});

it("lists offline and unsupported models only for global admins and excludes missing models for everyone", async () => {
  const c = context();
  const list = () => tool(c, "platform_models_list").execute({});
  const available = {
    id: "available",
    identifier: "available:latest",
    config: { digest: "current" },
  };
  await expect(list()).resolves.toMatchObject([
    available,
    { id: "offline" },
    { id: "unsupported" },
  ]);
  c.level = "workspace";
  await expect(list()).resolves.toMatchObject([available]);
  c.level = "admin";
  c.claims = workspaceAdmin;
  await expect(list()).resolves.toMatchObject([available]);
});
