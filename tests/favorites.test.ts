import { describe, expect, it, vi } from "vitest";
import {
  favoriteKey,
  settingFavoritesSchema,
} from "../packages/database/src/config/favoritesSchema";
import { createPlatformTools } from "../packages/realtime/src/platform/tools";
import type { PlatformContext } from "../packages/realtime/src/platform/registry";
import { database } from "./helpers/supabase";

const root = { type: "documentRepository", id: "repo" } as const;
const file = { ...root, filePath: "Projects/Team #1/index.html" };
const config = {
  version: "favorites-v2",
  showInSidebar: false,
  favorites: [
    root,
    { ...root, folderPath: "Projects/Team #1" },
    { ...root, folderPath: "Archive/Team #1" },
    file,
  ],
};

describe("document repository favorites", () => {
  it("distinguishes the root, nested folders, files and other resource types", () => {
    const { favorites } = settingFavoritesSchema.parse(config);
    expect(favorites).toEqual(config.favorites);
    const keys = favorites.map(favoriteKey);
    expect(new Set(keys).size).toBe(config.favorites.length);
    expect(keys).not.toContain(favoriteKey({ id: root.id, type: "agent" }));
  });

  it("identifies each path once per repository, even if its kind changes", () => {
    const samePath = { ...root, folderPath: file.filePath };
    expect(favoriteKey(file)).toEqual(favoriteKey(samePath));
    for (const duplicate of [file, samePath]) {
      expect(
        settingFavoritesSchema.safeParse({
          ...config,
          favorites: [...config.favorites, duplicate],
        }).success,
      ).toBe(false);
    }
    expect(
      settingFavoritesSchema.safeParse({
        ...config,
        favorites: [file, { ...file, id: "other" }],
      }).success,
    ).toBe(true);
  });

  it("only accepts one path on a document repository favorite", () => {
    for (const entry of [
      { ...file, folderPath: "Projects" },
      { ...file, type: "agent" },
      { ...root, type: "database", folderPath: "Projects" },
    ]) {
      expect(
        settingFavoritesSchema.safeParse({
          ...config,
          favorites: [entry],
        }).success,
      ).toBe(false);
    }
  });

  it.each([
    "",
    "/Projects",
    "Projects/",
    "a//b",
    ".",
    "a/../b",
    "a/./b",
    "a\\b",
    "a%2Fb",
    "a\u0000b",
    "a\ud800",
    ".empty-folder-placeholder",
    "a".repeat(1025),
  ])("rejects invalid or noncanonical paths (%#)", (path) => {
    for (const field of ["filePath", "folderPath"]) {
      expect(
        settingFavoritesSchema.safeParse({
          ...config,
          favorites: [{ ...root, [field]: path }],
        }).success,
      ).toBe(false);
    }
  });

  it("reads and writes folder and file paths through the caller's MCP favorites tools", async () => {
    const settings = { id: "settings", value: config };
    const { supabase, builders } = database({
      settings_user: { data: settings },
    });
    const context = {
      userId: "me",
      level: "user",
      claims: [{ organization_id: "workspace", role: "user" }],
      supabase,
    } as unknown as PlatformContext;
    const update = createPlatformTools(
      context,
      "platform_favorites_update",
    )[0]!;
    const get = createPlatformTools(context, "platform_favorites_get")[0]!;
    expect(update.inputSchema).toMatchObject({
      properties: {
        favorites: {
          items: {
            properties: {
              folderPath: { type: "string" },
              filePath: { type: "string" },
            },
          },
        },
      },
    });
    await expect(
      update.execute({
        ...config,
        favorites: [{ ...file, folderPath: "Projects" }],
      }),
    ).rejects.toThrow();
    expect(supabase.from).not.toHaveBeenCalled();
    await expect(get.execute({})).resolves.toEqual(config);
    settings.value = { ...config, favorites: [] };
    await update.execute({ ...config, userId: "other" });
    expect(builders.settings_user!.update).toHaveBeenCalledWith({
      value: config,
    });
    expect(builders.settings_user!.eq).toHaveBeenCalledWith("user_id", "me");
  });

  it("derives HTML names from authorized originals and preserves them when sorting", async () => {
    const settings = {
      id: "settings",
      value: { ...config, favorites: [] as typeof config.favorites },
    };
    const { supabase, builders } = database({
      settings_user: { data: settings },
      databases: {
        data: [
          {
            id: root.id,
            organization_id: "workspace",
            config: { type: "database-v2", identifier: "docs" },
          },
        ],
      },
    });
    const download = vi.fn(async (path: string) => {
      if (path.endsWith(".json"))
        return { data: null, error: { statusCode: "404" } };
      if (path.endsWith(".HTM")) throw new Error("unavailable");
      return { data: new Blob(["<title>Team &amp; Kalender</title>"]) };
    });
    const list = vi.fn(async (_: string, { search }: { search: string }) => ({
      data: [{ name: search, metadata: { size: 60, mimetype: "text/html" } }],
    }));
    const from = vi.fn(() => ({ download, list }));
    const context = {
      userId: "me",
      level: "user",
      claims: [{ organization_id: "workspace", role: "user" }],
      supabase: { ...supabase, storage: { from } },
    } as unknown as PlatformContext;
    const update = createPlatformTools(
      context,
      "platform_favorites_update",
    )[0]!;
    const others = [
      { ...root, filePath: "other.HTM" },
      { ...root, filePath: "image.png" },
      { ...root, folderPath: "pages.html" },
      { ...file, id: "inaccessible" },
    ];
    await update.execute({
      ...config,
      favorites: [file, ...others].map((item) => ({
        ...item,
        fileTitle: "Forged",
      })),
    });
    const titled = { ...file, fileTitle: "Team & Kalender" };
    expect(builders.settings_user!.update).toHaveBeenCalledWith({
      value: { ...config, favorites: [titled, ...others] },
    });
    expect(from).toHaveBeenCalledWith("database_files");
    expect(from).toHaveBeenCalledTimes(2);
    expect(download).toHaveBeenCalledWith(
      "workspace/repo/Projects/Team #1/index.html",
      undefined,
      expect.anything(),
    );
    settings.value.favorites = [titled, ...others];
    await update.execute({ ...config, favorites: [...others, file] });
    expect(builders.settings_user!.update).toHaveBeenLastCalledWith({
      value: { ...config, favorites: [...others, titled] },
    });
    expect(from).toHaveBeenCalledTimes(2);
  });
});
