import type { SupabaseClient } from "../_shared/_types.ts";
import type { externalModelInputSchema } from "./externalModelInputSchema.ts";
import type { z } from "zod";
/** Server-only: caller must authorize an administrator. Blank keys retain the stored key. */
export async function updateExternalAIModel(
  input: z.output<typeof externalModelInputSchema> & { id: string },
  { supabase }: { supabase: SupabaseClient },
) {
  try {
    // Atomically retain or replace the key with the connection it belongs to.
    const { error } = await supabase.rpc("update_external_ai_model", {
      target_model_id: input.id,
      external_model_id: input.modelId,
      base_url: input.baseUrl,
      api_key: input.apiKey,
      provider: input.provider,
      ...(input.modelType && { model_type: input.modelType }),
      ...(input.embeddingVectorSize && {
        embedding_vector_size: input.embeddingVectorSize,
      }),
      ...(input.contextSize !== undefined
        ? { context_size: input.contextSize ?? undefined }
        : {}),
      ...(input.region ? { region: input.region } : {}),
    });
    if (error) throw new Error();
  } catch {
    throw new Error("MODEL_UPDATE_FAILED");
  }
}
