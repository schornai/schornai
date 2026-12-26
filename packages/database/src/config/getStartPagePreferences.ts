import type { SupabaseClient } from "../_shared/_types.ts";
import { getCurrentUserConfig } from "./getCurrentUserConfig.ts";
import { getSystemStartPage } from "./getSystemStartPage.ts";
import {
  personalStartPageSchema,
  type PersonalStartPage,
} from "./startPage.ts";

/** Raw preferences for server-side resolution. Requires a user-scoped client. */
export async function getStartPagePreferences({
  supabase,
}: {
  supabase: SupabaseClient;
}) {
  const [system, value] = await Promise.all([
    getSystemStartPage({ supabase }),
    getCurrentUserConfig("startPage", { supabase }),
  ]);
  const personal: PersonalStartPage = personalStartPageSchema.safeParse(
    system.allowUserOverride ? value : undefined,
  ).data ?? {
    mode: "system",
    agentId: null,
  };
  return { system, personal };
}
