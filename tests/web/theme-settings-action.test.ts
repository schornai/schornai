import { beforeEach, expect, it, vi } from "vitest";
import { database } from "../helpers/supabase";
import { revalidatePath, updateTag } from "next/cache";
import { getThemeLocalized } from "../../apps/web/lib/themeLanguages";
import {
  getAccessMessageTemplate,
  parseAccessMessageTemplates,
} from "../../apps/web/lib/accessMessage";
import { themeSchema } from "../../apps/web/lib/theme";

const state = vi.hoisted(() => ({
  claims: "admin" as unknown,
  service: undefined as any,
  createService: vi.fn(),
}));
vi.mock("@/lib/serverActionClient", () => ({
  serverActionClient: {
    inputSchema: (schema: any) => ({
      action: (handler: any) => async (input: any) =>
        handler({ parsedInput: schema.parse(input) }),
    }),
  },
}));
vi.mock("@/lib/supabase/createSupabaseServerClient", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getClaims: async () => ({
        data: { claims: { organization_roles: state.claims } },
        error: null,
      }),
    },
  }),
}));
vi.mock("@/lib/supabase/createSupabaseServiceRoleClient", () => ({
  createSupabaseServiceRoleClient: () => {
    state.createService();
    return state.service;
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
import { updateThemeSettings } from "../../apps/web/app/(settings)/settings/theme/_actions/updateThemeSettings";

const input = {
  theme: {
    version: "theme-v2" as const,
    design: {
      base: "gray",
      font: "system",
      heading: "body",
      primary: "#123abc",
      radius: 12,
    } as const,
  },
  welcomeMessage: { de: "Welcome", en: "  " },
  accessMessage: { de: { subject: "Access", body: "Hello {{firstName}}" } },
};
beforeEach(() => {
  vi.clearAllMocks();
  state.claims = "admin";
});

it("saves all sections in a single atomic upsert and invalidates all consumers", async () => {
  const { supabase, builders } = database({ system_settings: {} });
  state.service = supabase;
  await updateThemeSettings(input);
  expect(supabase.from).toHaveBeenCalledTimes(1);
  expect(builders.system_settings.upsert).toHaveBeenCalledExactlyOnceWith(
    [
      { key: "theme", value: JSON.stringify(input.theme) },
      {
        key: "welcomeMessage",
        value: JSON.stringify({ localized: { de: "Welcome" } }),
      },
      {
        key: "accessMessage",
        value: JSON.stringify({ localized: input.accessMessage }),
      },
    ],
    { onConflict: "key" },
  );
  expect(updateTag).toHaveBeenCalledWith("systemConfigTheme");
  expect(updateTag).toHaveBeenCalledWith("systemConfigWelcomeMessage");
  expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  expect(revalidatePath).toHaveBeenCalledWith("/settings/user/new");
});
it("persists each default through serialization while exact language matches take priority", async () => {
  const { supabase, builders } = database({ system_settings: {} });
  state.service = supabase;
  const logo = { de: { url: "/de.svg" }, en: { url: "/en.svg" } };
  const welcomeMessage = { de: "Hallo", en: "Hello", fr: "Bonjour" };
  const accessMessage = {
    de: { subject: "Zugang", body: "Hallo" },
    en: { subject: "Account", body: "Hello" },
  };
  await updateThemeSettings({
    theme: { version: "theme-v2", logo },
    welcomeMessage,
    accessMessage,
    defaultLanguages: { logo: "en", welcomeMessage: "fr", accessMessage: "en" },
  });
  const rows = builders.system_settings.upsert.mock.calls[0][0];
  const saved = Object.fromEntries(
    rows.map(({ key, value }: { key: string; value: string }) => [key, value]),
  );
  const logos = themeSchema.parse(JSON.parse(saved.theme)).logo;
  const texts = JSON.parse(saved.welcomeMessage).localized;
  const templates = parseAccessMessageTemplates(saved.accessMessage);
  expect(getThemeLocalized(logos, "it")).toEqual(logo.en);
  expect(getThemeLocalized(texts, "it")).toEqual(welcomeMessage.fr);
  expect(getAccessMessageTemplate(templates, "it")).toEqual(accessMessage.en);
  expect(getThemeLocalized(logos, "de")).toEqual(logo.de);
  expect(getThemeLocalized(texts, "de")).toEqual(welcomeMessage.de);
  expect(getAccessMessageTemplate(templates, "de")).toEqual(accessMessage.de);
});

it.each([{ logo: "de" }, { welcomeMessage: "en" }, { accessMessage: "fr" }])(
  "rejects a missing or blank default before writing %j",
  async (defaultLanguages) => {
    await expect(
      updateThemeSettings({ ...input, defaultLanguages }),
    ).rejects.toThrow();
    expect(state.createService).not.toHaveBeenCalled();
  },
);

it.each([undefined, [], [{ organization_id: "workspace", role: "admin" }]])(
  "rejects non-global-admin claims before creating a privileged client: %j",
  async (claims) => {
    state.claims = claims;
    await expect(updateThemeSettings(input)).rejects.toThrow("NOT_AUTHORIZED");
    expect(state.createService).not.toHaveBeenCalled();
  },
);
it("validates every section before writing anything", async () => {
  await expect(
    updateThemeSettings({
      ...input,
      theme: {
        ...input.theme,
        design: { ...input.theme.design, primary: "invalid" },
      },
    }),
  ).rejects.toThrow();
  await expect(
    updateThemeSettings({
      ...input,
      accessMessage: { de: { subject: "Access", body: "{{unknown}}" } },
    }),
  ).rejects.toThrow();
  expect(state.createService).not.toHaveBeenCalled();
});
it("propagates a failed batch without invalidating any saved values", async () => {
  state.service = database({
    system_settings: { error: new Error("offline") },
  }).supabase;
  await expect(updateThemeSettings(input)).rejects.toThrow("offline");
  expect(updateTag).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});
