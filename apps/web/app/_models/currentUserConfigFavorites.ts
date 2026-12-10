import type { Automation } from "@schornio/aibox-package-database/automation/_types";
import { getAutomationsByIds } from "@schornio/aibox-package-database/automation/getAutomationsByIds";
import type { Agent } from "@schornio/aibox-package-database/agent/_types";
import type { DocumentRepository } from "@schornio/aibox-package-database/documentRepositories/_types";
import type { Transcriber_new } from "@schornio/aibox-package-database/transcriber/_types";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { getAgentsByIds } from "@schornio/aibox-package-database/agent/getAgentsByIds";
import { getCurrentUserConfig } from "@schornio/aibox-package-database/config/getCurrentUserConfig";
import { getDocumentRepositoriesByIds } from "@schornio/aibox-package-database/documentRepositories/getDocumentRepositoriesByIds";
import { getTranscribersByIds } from "@schornio/aibox-package-database/transcriber/getTranscribersByIds";

import {
  defaultFavorites,
  parseFavorites,
  type SettingFavorites,
} from "@schornio/aibox-package-database/config/favoritesSchema";
export {
  settingFavoritesSchema,
  type SettingFavorites,
} from "@schornio/aibox-package-database/config/favoritesSchema";

export const getCurrentUserConfigFavorites = cache(
  async (): Promise<
    SettingFavorites & {
      agents?: Agent[];
      automations?: Automation[];
      documentRepositories?: DocumentRepository[];
      transcribers?: Transcriber_new[];
    }
  > => {
    const supabase = await createSupabaseServerClient();
    const parsedFavoritesConfig = await getCurrentUserConfig("favorites", {
      supabase,
    });

    const config = parseFavorites(parsedFavoritesConfig);
    if (!config) return defaultFavorites;
    const { favorites, showInSidebar } = config;

    const favoriteIds = favorites.map((favorite) => favorite.id);

    const [agents, documentRepositories, transcribers, automations] =
      await Promise.all([
        getAgentsByIds(favoriteIds, { supabase }),
        getDocumentRepositoriesByIds(favoriteIds, { supabase }),
        getTranscribersByIds(favoriteIds, { supabase }),
        getAutomationsByIds(
          favorites
            .filter(({ type }) => type === "automation")
            .map(({ id }) => id),
          { supabase },
        ),
      ]);

    return {
      agents,
      automations,
      documentRepositories,
      favorites,
      showInSidebar,
      transcribers,
      version: "favorites-v2",
    };
  },
);
