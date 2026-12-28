import {
  type SettingFavorites,
  favoriteKey,
  settingFavoritesSchema,
} from "./favoritesSchema.ts";
import { StorageSession } from "../storage/_utils/StorageSession.ts";
import type { SupabaseClient } from "../_shared/_types.ts";
import { getCurrentUserConfig } from "./getCurrentUserConfig.ts";
import { getDocumentRepositoriesByIds } from "../documentRepositories/getDocumentRepositoriesByIds.ts";
import { getHtmlFileTitle } from "../storage/getHtmlFileTitle.ts";
import { setUserConfig } from "./setUserConfig.ts";
import { tryAsync } from "@schornio/aibox-package-utils/tryAsync";

type Favorite = SettingFavorites["favorites"][number];

async function addHtmlTitles(favorites: Favorite[], supabase: SupabaseClient) {
  const pages = favorites.filter(
    (item): item is Favorite & { filePath: string } =>
      item.type === "documentRepository" &&
      /\.html?$/i.test(item.filePath ?? ""),
  );
  if (!pages.length) return;

  // Capture titles once when a page is added. Reordering favorites and rendering
  // the sidebar must not download the user's HTML files again.
  const { data: previous } = settingFavoritesSchema.safeParse(
    await getCurrentUserConfig("favorites", { supabase }),
  );
  const saved = new Map(
    previous?.favorites
      .filter((item) => item.filePath)
      .map((item) => [favoriteKey(item), item]),
  );
  const added = [];
  for (const page of pages) {
    const existing = saved.get(favoriteKey(page));
    if (!existing) added.push(page);
    else if (existing.fileTitle) page.fileTitle = existing.fileTitle;
  }
  if (!added.length) return;

  const ids = [...new Set(added.map((page) => page.id))];
  const { data: repositories } = await tryAsync(() =>
    getDocumentRepositoriesByIds(ids, { supabase }),
  );
  if (!repositories) return;

  // Read one original at a time even when an MCP update adds several pages.
  // A missing file or unavailable title still leaves a usable path favorite.
  for (const page of added) {
    const repository = repositories.find(({ id }) => id === page.id);
    if (!repository) continue;
    const { data: title } = await tryAsync(() =>
      getHtmlFileTitle(
        page.filePath,
        new StorageSession({
          storage: {
            documentRepositoryId: repository.id,
            type: "documentRepository",
            workspaceId: repository.workspaceId,
          },
          supabaseStorage: supabase.storage,
        }),
      ),
    );
    if (title) page.fileTitle = title;
  }
}

/** Pass the authenticated caller's ID and their user-scoped client. */
export async function saveFavorites(
  input: Partial<SettingFavorites>,
  { supabase, userId }: { supabase: SupabaseClient; userId: string },
) {
  // Titles are derived from authorized files, never supplied by a client.
  const favorites = input.favorites?.map((item) => {
    const favorite = { ...item };
    delete favorite.fileTitle;
    return favorite;
  });
  if (favorites) await addHtmlTitles(favorites, supabase);
  await setUserConfig(
    userId,
    "favorites",
    favorites ? { ...input, favorites } : input,
    { supabase },
  );
}
