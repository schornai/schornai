import type { SupabaseClient } from "../_shared/_types.ts";
import { mapAIModel } from "./_mappers.ts";

export async function getAIModels({
  supabase,
  includeUnavailable = false,
}: {
  supabase: SupabaseClient;
  includeUnavailable?: boolean;
}) {
  const { data: models } = await supabase
    .from("ai_models")
    .select()
    .throwOnError();

  return models
    .map(mapAIModel)
    .filter(
      (model) =>
        includeUnavailable ||
        !("availability" in model.config) ||
        !model.config.availability ||
        model.config.availability === "available",
    );
}
