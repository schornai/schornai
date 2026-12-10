import { z } from "zod/mini";
export const settingFavoritesSchema = z.object({
  favorites: z.array(
    z.object({
      id: z.string(),
      type: z.union([
        z.literal("agent"),
        z.literal("transcriber"),
        z.literal("documentRepository"),
        z.literal("workspace"),
        z.literal("automation"),
      ]),
    }),
  ),
  showInSidebar: z._default(z.boolean(), true),
  version: z.literal("favorites-v2"),
});

export type SettingFavorites = z.infer<typeof settingFavoritesSchema>;

const legacyFavorites = z.array(
  z.object({
    id: z.string(),
    type: z.union([z.literal("chatbot"), z.literal("transcriber")]),
  }),
);

export const defaultFavorites: SettingFavorites = {
  favorites: [],
  showInSidebar: true,
  version: "favorites-v2",
};

export function parseFavorites(value: unknown): SettingFavorites | undefined {
  const current = settingFavoritesSchema.safeParse(value);
  if (current.success) return current.data;
  const legacy = legacyFavorites.safeParse(value);
  if (!legacy.success) return undefined;
  return {
    favorites: legacy.data.map(({ id, type }) => ({
      id,
      type: type === "chatbot" ? "agent" : type,
    })),
    showInSidebar: true,
    version: "favorites-v2",
  };
}
