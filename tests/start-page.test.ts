import { describe, expect, it, vi } from "vitest";
import { database, query } from "./helpers/supabase";
import type { SupabaseClient } from "../packages/database/src/_shared/_types";
import { resolveStartPage } from "../packages/database/src/config/resolveStartPage";
import { getStartPageSettings } from "../packages/database/src/config/getStartPageSettings";
import { savePersonalStartPage } from "../packages/database/src/config/savePersonalStartPage";
import { saveSystemStartPage } from "../packages/database/src/config/saveSystemStartPage";

const system = { agentId: "team", allowUserOverride: true };
const dashboard = { mode: "dashboard", agentId: null } as const;
const follow = { mode: "system", agentId: null } as const;
const custom = { mode: "agent", agentId: "my-agent" } as const;

function preferences(policy?: unknown, personal?: unknown, visible = true) {
  const { builders, supabase } = database({
    system_settings: {
      data: policy === undefined ? null : { value: JSON.stringify(policy) },
    },
    settings_user: {
      data: personal === undefined ? null : { id: "row", value: personal },
    },
    chatbots: { data: visible ? { organization_id: "workspace" } : null },
  });
  return {
    builders,
    supabase: supabase as unknown as SupabaseClient,
    userId: "caller",
  };
}

describe("start page resolution", () => {
  it("keeps the existing dashboard and permits personal choices on unconfigured installations", async () => {
    const db = preferences();
    expect(await resolveStartPage(db)).toEqual({
      agentId: null,
      allowUserOverride: true,
    });
    expect(db.builders.chatbots!.select).not.toHaveBeenCalled();
  });

  it.each([
    [undefined, "team"],
    [follow, "team"],
    [dashboard, null],
    [custom, "my-agent"],
    [{ mode: "agent", agentId: "../invalid" }, "team"],
  ] as const)("resolves the personal setting %j", async (personal, agentId) => {
    const db = preferences(system, personal);
    expect(await resolveStartPage(db)).toEqual({
      agentId,
      allowUserOverride: true,
    });
    if (agentId)
      expect(db.builders.chatbots!.eq).toHaveBeenCalledWith("id", agentId);
    else expect(db.builders.chatbots!.select).not.toHaveBeenCalled();
  });

  it.each([custom, dashboard])(
    "enforces the lock over a previously saved %j",
    async (personal) => {
      const locked = { ...system, allowUserOverride: false };
      const db = preferences(locked, personal);
      expect(await resolveStartPage(db)).toEqual(locked);
      expect(db.builders.settings_user!.update).not.toHaveBeenCalled();
      await expect(savePersonalStartPage(follow, db)).rejects.toThrow(
        "START_PAGE_LOCKED",
      );
      expect(
        await resolveStartPage(
          preferences({ agentId: null, allowUserOverride: false }, personal),
        ),
      ).toEqual({
        agentId: null,
        allowUserOverride: false,
      });
    },
  );

  it.each([custom, follow])(
    "falls back to the dashboard if the selected agent disappears or access is lost (%j)",
    async (personal) => {
      const db = preferences(system, personal, false);
      expect(await resolveStartPage(db)).toEqual({
        agentId: null,
        allowUserOverride: true,
      });
      expect(db.builders.chatbots!.select).toHaveBeenCalledTimes(1);
    },
  );

  it("does not unlock changes if the system policy is invalid", async () => {
    const db = preferences({ agentId: "team" }, custom);
    expect(await resolveStartPage(db)).toEqual({
      agentId: null,
      allowUserOverride: false,
    });
    await expect(savePersonalStartPage(dashboard, db)).rejects.toThrow(
      "START_PAGE_LOCKED",
    );
  });
});

describe("start page configuration", () => {
  it("uses only visible agent labels and masks a system agent outside the viewer's workspaces", async () => {
    const db = database({
      system_settings: { data: { value: JSON.stringify(system) } },
      settings_user: { data: { value: custom } },
      chatbots: {
        data: [
          { id: "my-agent", name: "Help", organizations: { name: "Office" } },
        ],
        count: 1,
      },
    });
    expect(
      await getStartPageSettings({
        supabase: db.supabase as unknown as SupabaseClient,
      }),
    ).toEqual({
      agents: [{ id: "my-agent", name: "Help", workspaceName: "Office" }],
      system: { agentId: null, allowUserOverride: true },
      personal: custom,
    });
    expect(db.builders.chatbots!.select).toHaveBeenCalledWith(
      "id,name,organizations!inner(name)",
      { count: "exact" },
    );
  });

  it("finds the system agent beyond a server-imposed page limit", async () => {
    const db = preferences(system);
    const page = (id: string) =>
      query({
        data: [{ id, name: "Help", organizations: { name: id } }],
        count: 2,
      });
    const first = page("alpha");
    const last = page("team");
    const from = vi
      .fn()
      .mockReturnValueOnce(db.builders.system_settings)
      .mockReturnValueOnce(db.builders.settings_user)
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(last);
    const result = await getStartPageSettings({
      supabase: { from } as unknown as SupabaseClient,
    });
    expect(result.system).toEqual(system);
    expect(result.agents.map(({ id }) => id)).toEqual(["alpha", "team"]);
    expect(last.range).toHaveBeenCalledWith(1, 500);
  });

  it("rejects unavailable agents on both save paths", async () => {
    const db = preferences(system, undefined, false);
    await expect(savePersonalStartPage(custom, db)).rejects.toThrow(
      "AGENT_UNAVAILABLE",
    );
    await expect(saveSystemStartPage(system, db)).rejects.toThrow(
      "AGENT_UNAVAILABLE",
    );
    expect(db.builders.settings_user!.insert).not.toHaveBeenCalled();
    expect(db.builders.system_settings!.upsert).not.toHaveBeenCalled();
  });

  it("replaces a stale personal record and clears the system default without an agent lookup", async () => {
    const db = preferences(system, { ...custom, stale: true });
    await savePersonalStartPage(follow, db);
    expect(db.builders.settings_user!.update).toHaveBeenCalledWith({
      value: follow,
    });
    expect(db.builders.settings_user!.eq).toHaveBeenCalledWith(
      "user_id",
      "caller",
    );
    expect(db.builders.settings_user!.single).toHaveBeenCalled();
    await saveSystemStartPage({ ...system, agentId: null }, db);
    expect(db.builders.system_settings!.upsert).toHaveBeenCalled();
    expect(db.builders.chatbots!.select).not.toHaveBeenCalled();
  });
});
