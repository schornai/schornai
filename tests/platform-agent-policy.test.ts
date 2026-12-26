import { describe, it, expect } from "vitest";
import { createPlatformTools } from "../packages/realtime/src/platform/tools";
import { platformAgentApprovals } from "../packages/realtime/src/platform/agentTools";
import {
  defaultPlatformApprovals,
  getPlatformApprovals,
  platformPolicyCeiling,
} from "../packages/database/src/mcp/platformAgentPolicy";
import type { PlatformContext } from "../packages/realtime/src/platform/registry";
function context(approvals = { ...defaultPlatformApprovals }): PlatformContext {
  return {
    approvals,
    level: platformPolicyCeiling(approvals),
    claims: "admin",
    userId: "me",
    supabase: {},
    supabaseServiceRole: {},
  } as PlatformContext;
}
function approval(c: PlatformContext, name: string, input = {}) {
  const config = platformAgentApprovals(createPlatformTools(c));
  const rule = config[name];
  return typeof rule === "function" ? rule(input, {} as never) : rule;
}
describe("platform agent approval policy", () => {
  it("defaults to automatic user/editor, approval for workspace writes and disabled admin", () => {
    const c = context();
    expect(approval(c, "platform_profile_name_update")).toBe("approved");
    expect(approval(c, "platform_file_write")).toBe("approved");
    expect(approval(c, "platform_xrag_saved_package_list")).toBe("approved");
    expect(approval(c, "platform_agent_create")).toBe("user-approval");
    expect(
      createPlatformTools(c).some((t) => t.name === "platform_user_create"),
    ).toBe(false);
  });
  it("keeps legacy ceilings without automatically approving existing writes", () => {
    const approvals = getPlatformApprovals({ level: "editor" });
    expect(approvals).toEqual({
      user: "ask",
      editor: "ask",
      workspace: "off",
      admin: "off",
    });
    const c = context(approvals);
    expect(approval(c, "platform_file_history")).toBe("approved");
    expect(approval(c, "platform_file_write")).toBe("user-approval");
  });
  it("keeps the separate approval for package downloads with database mounts", () => {
    const c = context();
    expect(approval(c, "platform_xrag_export_download")).toBe("approved");
    c.hasDatabaseMounts = true;
    expect(approval(c, "platform_xrag_export_download")).toBe("user-approval");
  });
  it("approves reads and asks for writes only at the configured level", () => {
    const c = context({
      user: "ask",
      editor: "off",
      workspace: "auto",
      admin: "off",
    });
    expect(approval(c, "platform_agents_list")).toBe("approved");
    expect(approval(c, "platform_profile_name_update")).toBe("user-approval");
    expect(approval(c, "platform_activity_delete")).toBe("user-approval");
    expect(approval(c, "platform_agent_create")).toBe("approved");
    expect(approval(c, "platform_automations_list")).toBeUndefined();
    expect(
      createPlatformTools(c).some((t) => t.name === "platform_file_write"),
    ).toBe(false);
  });
  it("never widens actual caller permissions", () => {
    const c = context();
    c.claims = [{ organization_id: "a", role: "user" }];
    expect(
      createPlatformTools(c).some((t) => t.name === "platform_agent_create"),
    ).toBe(false);
    expect(
      createPlatformTools(c).some((t) => t.name === "platform_file_write"),
    ).toBe(false);
  });
  it.each([
    ["platform_asset_upload", { kind: "theme" }],
    ["platform_asset_upload_url", { kind: "theme" }],
    ["platform_profile_password_reset", { userId: "someone-else" }],
    ["platform_models_list", { includeConnectionDetails: true }],
  ] as const)(
    "prevents privileged variants bypassing admin-off: %s",
    async (name, input) => {
      const c = context();
      expect(approval(c, name, input)).toBe("denied");
      await expect(
        createPlatformTools(c)
          .find((t) => t.name === name)!
          .execute(input),
      ).rejects.toThrow("PLATFORM_TOOL_DISABLED");
    },
  );
  it("asks for admin variants while leaving own avatar uploads automatic", () => {
    const c = context({
      user: "auto",
      editor: "auto",
      workspace: "ask",
      admin: "ask",
    });
    expect(approval(c, "platform_asset_upload", { kind: "avatar" })).toBe(
      "approved",
    );
    expect(
      approval(c, "platform_asset_upload", { kind: "avatar", userId: "other" }),
    ).toBe("user-approval");
    expect(approval(c, "platform_asset_upload", { kind: "theme" })).toBe(
      "user-approval",
    );
  });
  it("rechecks off at execution even after tools were discovered", async () => {
    const c = context();
    const tool = createPlatformTools(c).find(
      (t) => t.name === "platform_agent_create",
    )!;
    c.approvals!.workspace = "off";
    await expect(tool.execute({})).rejects.toThrow("PLATFORM_TOOL_DISABLED");
  });
  it("all off exposes no platform tools", () => {
    expect(
      createPlatformTools(
        context({ user: "off", editor: "off", workspace: "off", admin: "off" }),
      ),
    ).toEqual([]);
  });
});

it("requires a human decision before granting another tool approval", () => {
  const c = context();
  expect(approval(c, "platform_chat_tool_approval", { approved: true })).toBe(
    "user-approval",
  );
  expect(approval(c, "platform_chat_tool_approval", { approved: false })).toBe(
    "approved",
  );
});

it.each(["platform_user_delete", "platform_workspace_delete"])(
  "requires explicit approval for %s even with automatic admin writes",
  (name) => {
    expect(approval(context(), name)).toBeUndefined();
    const c = context({ ...defaultPlatformApprovals, admin: "auto" });
    expect(approval(c, name, { confirmDeletion: true })).toBe("user-approval");
  },
);

it.each(["platform_automation_save", "platform_automation_run"])(
  "requires consent before delegating future execution through %s",
  (name) => {
    expect(approval(context(), name)).toBe("user-approval");
    expect(
      approval(
        context({
          user: "auto",
          editor: "auto",
          workspace: "auto",
          admin: "auto",
        }),
        name,
      ),
    ).toBe("user-approval");
    expect(
      createPlatformTools(
        context({
          user: "auto",
          editor: "off",
          workspace: "auto",
          admin: "off",
        }),
      ).some((tool) => tool.name === name),
    ).toBe(false);
  },
);
