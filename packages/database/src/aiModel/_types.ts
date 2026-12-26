import { isExternalModelType, type ExternalModelType } from "./_schema.ts";
import type {
  aiModelExternalLLMV1Schema,
  aiModelExternalEmbeddingSchema,
  aiModelExternalTranscriptionSchema,
  aiModelMLXWhisperV1Schema,
  aiModelOllamaEmbeddingV1Schema,
  aiModelOllamaLLMV1Schema,
} from "./_schema.ts";
import type { Database } from "../_shared/_supabase.ts";
import type { Image } from "../_shared/_types.ts";
import type z from "zod/v4";

export type AIModelRow = Database["public"]["Tables"]["ai_models"]["Row"];

type AIModelBase = {
  id: AIModelRow["id"];

  createdAt: Date; // <-- map AIModelRow['created_at'];

  name: AIModelRow["name"];
  description: AIModelRow["description"];
  image?: Image;

  identifier: AIModelRow["identifier"];
};

export type AIModelExternalLLM = z.infer<typeof aiModelExternalLLMV1Schema>;

export type AIModelLLM = AIModelBase &
  (z.infer<typeof aiModelOllamaLLMV1Schema> | AIModelExternalLLM);

export type AIModelEmbedding = AIModelBase &
  (
    | z.infer<typeof aiModelOllamaEmbeddingV1Schema>
    | z.infer<typeof aiModelExternalEmbeddingSchema>
  );

export type AIModelTranscription = AIModelBase &
  (
    | z.infer<typeof aiModelMLXWhisperV1Schema>
    | z.infer<typeof aiModelExternalTranscriptionSchema>
  );

export type AIModel = AIModelLLM | AIModelEmbedding | AIModelTranscription;

export function isExternalAIModel(
  model: AIModel,
): model is Extract<AIModel, { type: ExternalModelType }> {
  return isExternalModelType(model.type);
}

export type LocalModel = Extract<
  AIModel,
  { type: "ollama_llm_v1" | "ollama_embedding_v1" }
>;
