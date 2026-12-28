"use server";

import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { getCurrentUser } from "@schornio/aibox-package-database/user/getCurrentUser";
import { revalidatePath } from "next/cache";
import { saveFavorites } from "@schornio/aibox-package-database/config/saveFavorites";
import { serverActionClient } from "@/lib/serverActionClient";
import { settingFavoritesSchema } from "../../_models/currentUserConfigFavorites";
import { z } from "zod/mini";

export const updateFavorite = serverActionClient
  .inputSchema(z.partial(settingFavoritesSchema))
  .action(async ({ parsedInput }) => {
    const supabase = await createSupabaseServerClient();
    const user = await getCurrentUser({ supabaseAuth: supabase.auth });
    await saveFavorites(parsedInput, { supabase, userId: user.id });
    revalidatePath("/", "layout");
  });
