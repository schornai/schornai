import { z } from "zod/v4";

const ollamaInventory = {
  availability: z
    .enum(["available", "offline", "missing", "unsupported"])
    .optional(),
  digest: z.string().optional(),
  discovered: z.boolean().optional(),
  ollamaIdentifier: z.string(),
  publishedDigest: z.string().optional(),
  publishedIdentifier: z.string().optional(),
};

export const aiModelOllamaLLMV1Schema = z.object({
  config: z.object({
    contextSize: z.number().int().positive().optional(),
    featureThinking: z.boolean(),
    featureTools: z.boolean(),
    featureVision: z.boolean(),
    ...ollamaInventory,
  }),
  type: z.literal("ollama_llm_v1"),
});

export const embeddingVectorSizes = [384, 768, 1024, 1536] as const;
export const embeddingVectorSizeSchema = z.literal(embeddingVectorSizes);

export const aiModelOllamaEmbeddingV1Schema = z.object({
  config: z.object({
    contextSize: z.number().int().positive().optional(),
    embeddingVectorSize: embeddingVectorSizeSchema.optional(),
    ...ollamaInventory,
  }),
  type: z.literal("ollama_embedding_v1"),
});

export const aiModelMLXWhisperV1Schema = z.object({
  config: z.object({
    fileSystemIdentifier: z.string(),
  }),
  type: z.literal("mlx_whisper_v1"),
});

export const externalModelProviders = [
  "mistral",
  "huggingface",
  "openai",
  "openai-azure",
  "antropic",
  "antropic-aws",
  "google",
  "openai-compatible",
] as const;
export const externalModelProviderSchema = z.enum(externalModelProviders);
export type ExternalModelProvider = z.infer<typeof externalModelProviderSchema>;

export const externalModelTypes = [
  "external_llm_v1",
  "external_embedding_v1",
  "external_transcription_v1",
] as const;
export type ExternalModelType = (typeof externalModelTypes)[number];
export function isExternalModelType(type: string): type is ExternalModelType {
  return externalModelTypes.some((external) => external === type);
}

export const mediaModelProviders = [
  "openai",
  "openai-azure",
  "openai-compatible",
  "mistral",
  "google",
] as const;
export function supportsExternalMediaModels(provider: ExternalModelProvider) {
  return mediaModelProviders.some((supported) => supported === provider);
}
const connectionSchema = z.object({
  provider: externalModelProviderSchema,
  modelId: z.string().min(1),
  baseUrl: z.string(),
  region: z.string().optional(),
  headers: z.record(z.string(), z.string()).default({}),
});
const mediaConnectionSchema = connectionSchema.extend({
  provider: z.enum(mediaModelProviders),
});
export const aiModelExternalLLMV1Schema = z.object({
  type: z.literal("external_llm_v1"),
  config: connectionSchema.extend({
    contextSize: z.number().int().positive().optional(),
  }),
});
export const aiModelExternalEmbeddingSchema = z.object({
  type: z.literal("external_embedding_v1"),
  config: mediaConnectionSchema.extend({
    embeddingVectorSize: embeddingVectorSizeSchema,
  }),
});
export const aiModelExternalTranscriptionSchema = z.object({
  type: z.literal("external_transcription_v1"),
  config: mediaConnectionSchema,
});
export const externalAIModelSchema = z.discriminatedUnion("type", [
  aiModelExternalLLMV1Schema,
  aiModelExternalEmbeddingSchema,
  aiModelExternalTranscriptionSchema,
]);
