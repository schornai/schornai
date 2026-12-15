import type { externalModelInputSchema } from "./externalModelInputSchema.ts";
import type { z } from "zod";
import type { SupabaseClient } from "../_shared/_types.ts";

/** Server-only operation: callers must authorize an administrator before passing a service-role client. */
export async function createExternalAIModel(
  input: z.input<typeof externalModelInputSchema>,
  { supabase }: { supabase: SupabaseClient },
) {
  try {
    // Connection metadata and credentials must commit in one transaction.
    const { data: id, error } = await supabase.rpc("create_external_ai_model", {
      model_name: input.name,
      external_model_id: input.modelId,
      base_url: input.baseUrl,
      api_key: input.apiKey,
      provider: input.provider ?? "openai-compatible",
      ...(input.modelType && { model_type: input.modelType }),
      ...(input.embeddingVectorSize && {
        embedding_vector_size: input.embeddingVectorSize,
      }),
      ...(input.contextSize !== undefined
        ? { context_size: input.contextSize ?? undefined }
        : {}),
      ...(input.region ? { region: input.region } : {}),
    });
    if (error || !id) throw new Error();
    return id;
  } catch {
    // Database and transport errors can contain credentials. Never expose them.
    throw new Error("MODEL_CREATE_FAILED");
  }
}
