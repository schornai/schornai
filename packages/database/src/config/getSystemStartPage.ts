import type { SupabaseClient } from "../_shared/_types.ts";
import { getSystemConfig } from "./getSystemConfig.ts";
import { systemStartPageSchema, type SystemStartPage } from "./startPage.ts";

/** Server only. Check the selected agent against the viewer's access before use. */
export async function getSystemStartPage({
  supabase,
}: {
  supabase: SupabaseClient;
}): Promise<SystemStartPage> {
  const value = await getSystemConfig("startPage", { supabase });
  if (value === undefined) return { agentId: null, allowUserOverride: true };
  try {
    return systemStartPageSchema.parse(JSON.parse(value));
  } catch {
    // A corrupt policy must never unlock personal changes.
    return { agentId: null, allowUserOverride: false };
  }
}
