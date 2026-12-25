import { describe, expect, it, vi } from "vitest";
import type { AccessTokenWebhookBody } from "./_types.ts";
import type { SupabaseClient } from "../_shared/_types.ts";
import { buildAccessToken } from "./buildAccessToken.ts";
import { database, query } from "../../../../tests/helpers/supabase.ts";

const provider = "sso:11111111-1111-4111-8111-111111111111";
function setup({
  trusted = {},
  untrusted = {},
  organizations = [],
  roles = [],
  sso = true,
}: {
  trusted?: Record<string, unknown>;
  untrusted?: Record<string, unknown>;
  organizations?: Record<string, unknown>[];
  roles?: Record<string, unknown>[];
  sso?: boolean;
} = {}) {
  const { supabase, builders } = database({
    organizations: { data: organizations, count: organizations.length },
    user_roles: {
      data: roles.map((role, i) => ({ id: String(i), ...role })),
      count: roles.length,
    },
  });
  const joined = organizations.filter((org) => org.auto_join);
  const autoJoin = query({ data: joined, count: joined.length });
  builders.organizations!.eq.mockReturnValue(autoJoin);
  const user = {
    id: "u1",
    is_sso_user: sso,
    user_metadata: { custom_claims: untrusted },
    identities: [
      { user_id: "u1", provider, identity_data: { custom_claims: trusted } },
    ],
  };
  const getUserById = vi.fn(async () => ({ data: { user }, error: null }));
  const client = { ...supabase, auth: { admin: { getUserById } } };
  const event: AccessTokenWebhookBody = {
    user_id: "u1",
    claims: {
      app_metadata: { provider: sso ? provider : "email" },
      user_metadata: { custom_claims: untrusted },
    },
  };
  return {
    autoJoin,
    builders,
    event,
    getUserById,
    run: () =>
      buildAccessToken(event, {
        supabaseServiceRole: client as unknown as SupabaseClient,
      }),
    user,
  };
}

describe("access-token role aggregation", () => {
  it.each(["admin", '"admin"', ["invalid", "admin"]])(
    "honors an Auth-managed SAML admin override %j",
    async (overrides) => {
      expect(await setup({ trusted: { overrides } }).run()).toBe("admin");
    },
  );

  it.each([true, false])(
    "ignores user-editable groups and administrator overrides (SSO: %j)",
    async (sso) => {
      const test = setup({
        sso,
        untrusted: { groups: ["admins"], overrides: "admin" },
        organizations: [{ id: "secret", saml_mapping_editor: "admins" }],
      });
      expect(await test.run()).toEqual([]);
      if (!sso) expect(test.getUserById).not.toHaveBeenCalled();
    },
  );

  it("does not trust SSO metadata without the matching Auth identity", async () => {
    const test = setup({ trusted: { overrides: "admin" } });
    test.user.identities[0]!.provider = "email";
    expect(await test.run()).toEqual([]);
    test.user.identities[0]!.provider = provider;
    test.user.identities[0]!.user_id = "other";
    expect(await test.run()).toEqual([]);
    test.user.identities[0]!.user_id = "u1";
    test.user.is_sso_user = false;
    expect(await test.run()).toEqual([]);
  });

  it("fails closed when the Auth identity lookup fails", async () => {
    const test = setup({ untrusted: { overrides: "admin" } });
    test.getUserById.mockResolvedValue({
      data: { user: null },
      error: { message: "private backend error" },
    } as never);
    await expect(test.run()).rejects.toThrow("Unable to verify SSO identity");
  });

  it.each(["mapping", "role", "auto-join"])(
    "never signs partial permissions after a failed %s lookup",
    async (source) => {
      const { autoJoin, builders, run } = setup({
        organizations: [
          { auto_join: true, id: "shared", saml_mapping_editor: "writers" },
        ],
        roles: [{ organization_id: "shared", role: "user" }],
        trusted: { groups: ["writers"] },
      });
      const failed = {
        data: null,
        error: { message: "private backend error" },
      };
      if (source === "mapping")
        builders.organizations!.range.mockResolvedValueOnce(failed);
      if (source === "role")
        builders.user_roles!.range.mockResolvedValueOnce(failed);
      if (source === "auto-join") autoJoin.range.mockResolvedValueOnce(failed);
      await expect(run()).rejects.toThrow(
        "Unable to verify workspace permissions",
      );
    },
  );

  it("uses every page of mappings, roles and auto-joins even below the requested page size", async () => {
    const { builders, autoJoin, run } = setup({
      trusted: { groups: ["writers"] },
    });
    const shared = {
      id: "shared",
      saml_mapping_editor: "writers",
      auto_join: true,
    };
    const sources = [
      [
        builders.organizations!,
        { id: "other" },
        shared,
        { id: "third", auto_join: true },
      ],
      [
        builders.user_roles!,
        { id: "r1", organization_id: "shared", role: "user" },
        { id: "r2", organization_id: "other", role: "editor" },
      ],
      [autoJoin, shared, { id: "third" }],
    ] as const;
    for (const [builder, ...rows] of sources)
      for (const row of rows)
        builder.range.mockResolvedValueOnce({
          data: [row],
          count: rows.length,
        });
    expect(await run()).toEqual([
      { organization_id: "shared", role: "editor" },
      { organization_id: "other", role: "editor" },
      { organization_id: "third", role: "user" },
    ]);
    for (const [builder] of sources) {
      expect(builder.order).toHaveBeenCalledWith("id");
      expect(builder.range).toHaveBeenNthCalledWith(2, 1, 500);
    }
    expect(builders.organizations!.select).toHaveBeenCalledWith("*", {
      count: "exact",
    });
    expect(builders.organizations!.eq).toHaveBeenCalledWith("auto_join", true);
    expect(builders.user_roles!.eq).toHaveBeenCalledWith("user_id", "u1");
  });

  it("fails closed when the total cannot be parsed", async () => {
    const { builders, run } = setup();
    builders.user_roles!.range.mockResolvedValueOnce({ data: [], count: NaN });
    await expect(run()).rejects.toThrow(
      "Unable to verify workspace permissions",
    );
  });

  it.each([
    { data: [{ id: "other" }], count: null },
    { data: [{ id: "other" }], count: 3 },
    { data: [{ id: "first" }], count: 2 },
    { data: [], count: 2 },
    { data: [{ id: "other" }, { id: "extra" }], count: 2 },
    { data: null, error: { message: "private backend error" } },
  ])("rejects an incomplete or inconsistent later page %j", async (page) => {
    const { builders, run } = setup({ trusted: { groups: ["writers"] } });
    builders
      .organizations!.range.mockResolvedValueOnce({
        data: [{ id: "first" }],
        count: 2,
      })
      .mockResolvedValueOnce(page);
    await expect(run()).rejects.toThrow(
      "Unable to verify workspace permissions",
    );
  });

  it("honors a database administrator independently of SAML groups", async () => {
    expect(await setup({ sso: false, roles: [{ role: "admin" }] }).run()).toBe(
      "admin",
    );
  });

  it("uses the user mapping, the editor mapping and nested group arrays", async () => {
    expect(
      await setup({
        trusted: { groups: [["read"], null, 42, ["edit"]] },
        organizations: [
          { id: "readers", saml_mapping_user: "read" },
          {
            id: "writers",
            saml_mapping_editor: "edit",
            saml_mapping_user: "read",
          },
        ],
      }).run(),
    ).toEqual([
      { organization_id: "readers", role: "user" },
      { organization_id: "writers", role: "editor" },
    ]);
  });

  it.each([
    { organization_id: "org", role: "editor" },
    '{"organization_id":"org","role":"editor"}',
    '[{"organization_id":"org","role":"editor"}]',
    [{ organization_id: "org", role: "editor" }, false],
  ])("accepts supported trusted override encodings %j", async (overrides) => {
    expect(await setup({ trusted: { overrides } }).run()).toEqual([
      { organization_id: "org", role: "editor" },
    ]);
  });

  it.each([undefined, null, 1, "invalid json", '{"role":"bad"}', false])(
    "ignores malformed overrides %j",
    async (overrides) => {
      expect(await setup({ trusted: { overrides } }).run()).toEqual([]);
    },
  );

  it("combines trusted groups, overrides, database roles and auto joins", async () => {
    expect(
      await setup({
        trusted: {
          groups: ["read"],
          overrides: [
            { organization_id: "readers", role: "editor" },
            { organization_id: "extra", role: "user" },
          ],
        },
        organizations: [
          { id: "readers", saml_mapping_user: "read", auto_join: true },
          { id: "auto", auto_join: true },
        ],
        roles: [
          { organization_id: "readers", role: "user" },
          { organization_id: "extra", role: "editor" },
          { organization_id: "db", role: "workspace-admin" },
          { role: "user" },
        ],
      }).run(),
    ).toEqual([
      { organization_id: "readers", role: "editor" },
      { organization_id: "extra", role: "editor" },
      { organization_id: "db", role: "workspace-admin" },
      { organization_id: "auto", role: "user" },
    ]);
  });
});
