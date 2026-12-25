import { expect, it, vi } from "vitest";
import {
  profileResourceSchema,
  readProfile,
} from "../../apps/web/lib/htmlSdk/profile";
import { database } from "../helpers/supabase";
import type { SupabaseClient } from "../../packages/database/src/_shared/_types";

const user = {
  id: crypto.randomUUID(),
  email: "me@example.test",
  aud: "authenticated",
  app_metadata: { provider: "email", roles: ["admin"] },
  user_metadata: {
    custom_claims: {
      first_name: "SSO",
      lastName: "Example",
      groups: ["internal"],
    },
  },
  created_at: "2026-01-01",
  last_sign_in_at: "2026-12-01",
};
const resource = { type: "user", access: "read", fields: ["id"] };

function setup(row: unknown = null) {
  const { supabase, builders } = database({ user_profiles: { data: row } });
  const getUser = vi.fn(async () => ({ data: { user } }));
  const client = {
    ...supabase,
    auth: { getUser },
  } as unknown as SupabaseClient;
  return { getUser, client, profile: builders.user_profiles! };
}

it("limits read-only user grants to a nonempty, unique list of known profile fields", () => {
  expect(profileResourceSchema.parse(resource)).toEqual(resource);
  for (const invalid of [
    { type: "profile" },
    { access: "ask" },
    { access: "auto" },
    { userId: "someone-else" },
    { fields: undefined },
    { fields: [] },
    { fields: ["email", "email"] },
    { fields: ["id", "avatarUrl"] },
    { fields: ["app_metadata"] },
    { fields: ["access_token"] },
    { fields: ["__proto__"] },
  ])
    expect(
      profileResourceSchema.safeParse({ ...resource, ...invalid }).success,
    ).toBe(false);
});

it("uses the verified identity for ID and email without a profile lookup", async () => {
  const { client, getUser } = setup();
  const identity = profileResourceSchema.parse(resource);
  expect(await readProfile(identity, user, client)).toEqual({ id: user.id });
  const email = profileResourceSchema.parse({ ...resource, fields: ["email"] });
  expect(await readProfile(email, user, client)).toEqual({ email: user.email });
  expect(
    await readProfile(email, { ...user, email: undefined }, client),
  ).toEqual({ email: null });
  expect(getUser).not.toHaveBeenCalled();
});

it("uses the app's local and SSO name precedence and never forwards metadata or private URLs", async () => {
  const { client, profile } = setup({
    first_name: "Local",
    last_name: null,
    avatar_url: "https://private.test/?token=secret",
  });
  const grant = profileResourceSchema.parse({
    ...resource,
    fields: ["name", "firstName", "lastName", "email", "id"],
  });
  expect(await readProfile(grant, user, client)).toEqual({
    id: user.id,
    email: user.email,
    name: "Local Example",
    firstName: "Local",
    lastName: "Example",
  });
  expect(profile.eq).toHaveBeenCalledWith("id", user.id);
  const nameOnly = profileResourceSchema.parse({
    ...resource,
    fields: ["name"],
  });
  expect(await readProfile(nameOnly, user, client)).toEqual({
    name: "Local Example",
  });
});

it("never substitutes a private email for an absent name or follows a changed session", async () => {
  const { client, getUser } = setup({ first_name: "", last_name: "" });
  const grant = profileResourceSchema.parse({ ...resource, fields: ["name"] });
  expect(await readProfile(grant, user, client)).toEqual({ name: null });
  getUser.mockResolvedValueOnce({
    data: { user: { ...user, id: crypto.randomUUID() } },
  });
  await expect(readProfile(grant, user, client)).rejects.toThrow(
    "NOT_AUTHORIZED",
  );
});
