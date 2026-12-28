import type { LocalModel } from "./_types.ts";
import type { SupabaseClient } from "../_shared/_types.ts";

/** Trusted discovery only. Each tag is independent. A concurrent XRAG publication
 * or another server changing the observed version must never be overwritten. */
export async function saveLocalModel(
  entry: Pick<LocalModel, "type" | "identifier" | "config">,
  previous: LocalModel | undefined,
  { supabase }: { supabase: SupabaseClient },
) {
  const { type, config, identifier } = entry;
  if (previous) {
    await supabase
      .from("ai_models")
      .update({ config, type })
      .eq("id", previous.id)
      .eq("config", JSON.stringify(previous.config))
      .select("id")
      .single()
      .throwOnError();
  } else {
    await supabase
      .from("ai_models")
      .insert({ config, identifier, name: identifier, type })
      .throwOnError();
  }
}
