import { validateStoragePath } from "../storage/validatePath.ts";
import { z } from "zod/mini";

const favoriteSchema = z
  .object({
    filePath: z.optional(z.string()),
    fileTitle: z.optional(z.string()),
    folderPath: z.optional(z.string()),
    id: z.string(),
    type: z.union([
      z.literal("agent"),
      z.literal("transcriber"),
      z.literal("documentRepository"),
      z.literal("database"),
      z.literal("workspace"),
      z.literal("automation"),
    ]),
  })
  .check(
    z.refine(({ type, folderPath, filePath }) => {
      const path = folderPath ?? filePath;
      if (path === undefined) return true;
      if (
        type !== "documentRepository" ||
        (folderPath !== undefined && filePath !== undefined)
      )
        return false;
      try {
        return path.isWellFormed() && validateStoragePath(path) === path;
      } catch {
        return false;
      }
    }),
  );

export const settingFavoritesSchema = z.object({
  favorites: z.array(favoriteSchema).check(
    z.refine((favorites) => {
      const targets = favorites.filter(
        ({ filePath, folderPath }) => filePath || folderPath,
      );
      return new Set(targets.map(favoriteKey)).size === targets.length;
    }),
  ),
  showInSidebar: z._default(z.boolean(), true),
  version: z.literal("favorites-v2"),
});

export type SettingFavorites = z.infer<typeof settingFavoritesSchema>;
export type DocumentFavoriteTarget = Pick<
  SettingFavorites["favorites"][number],
  "folderPath" | "filePath" | "fileTitle"
>;

// A repository path opens the same URL whether it points to a file or a folder.
export function favoriteKey({
  type,
  id,
  folderPath,
  filePath,
}: z.infer<typeof favoriteSchema>) {
  const path = folderPath ?? filePath;
  return path === undefined
    ? `${type}:${id}`
    : JSON.stringify([type, id, path]);
}
