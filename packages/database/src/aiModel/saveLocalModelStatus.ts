import type { SupabaseClient } from "../_shared/_types.ts";
import type { getLocalModelStatus } from "./getLocalModelStatus.ts";

/** Trusted discovery only. Keep URLs, environment settings and raw errors private. */
export async function saveLocalModelStatus(
  status: Awaited<ReturnType<typeof getLocalModelStatus>>,
  { supabase }: { supabase: SupabaseClient },
) {
  await supabase
    .from("system_settings")
    .upsert(
      { key: "localModelStatus", value: JSON.stringify(status) },
      { onConflict: "key" },
    )
    .throwOnError();
}
