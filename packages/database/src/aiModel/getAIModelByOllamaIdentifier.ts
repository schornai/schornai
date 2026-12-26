import type { SupabaseClient } from "../_shared/_types.ts";
import { mapAIModel } from "./_mappers.ts";
import { ollamaAliases } from "./canonicalOllamaName.ts";

/** Resolve the runtime identifier exposed by mapAIModel, not the artifact identifier. */
export async function getAIModelByOllamaIdentifier(
  ollamaIdentifier: string,
  {
    abortSignal = new AbortController().signal,
    supabase,
  }: { abortSignal?: AbortSignal; supabase: SupabaseClient },
) {
  const names = ollamaAliases(ollamaIdentifier);
  const query = supabase
    .from("ai_models")
    .select()
    .abortSignal(abortSignal)
    .in("type", ["ollama_llm_v1", "ollama_embedding_v1"]);
  const { data } = await (
    names.length === 1
      ? query.eq("config->>ollamaIdentifier", ollamaIdentifier)
      : query.in("config->>ollamaIdentifier", names)
  )
    .single()
    .throwOnError();

  return mapAIModel(data);
}
