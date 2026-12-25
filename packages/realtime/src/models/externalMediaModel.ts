import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import type { Provider } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createAzure } from "@ai-sdk/azure";
import { createMistral } from "@ai-sdk/mistral";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { getExternalAIModelConnection } from "@schornio/aibox-package-database/aiModel/getExternalAIModelConnection";
import type { mediaModelProviders } from "@schornio/aibox-package-database/aiModel/_schema";
import { externalProviderOptions } from "./externalProviderOptions.ts";

function mediaProvider(
  config: { provider: (typeof mediaModelProviders)[number]; baseUrl: string },
  apiKey: string,
) {
  const options = externalProviderOptions(config, apiKey);
  switch (config.provider) {
    case "google":
      return createGoogleGenerativeAI(options);
    case "mistral":
      return createMistral(options);
    case "openai-azure":
      return createAzure(options);
    case "openai":
    case "openai-compatible":
      return createOpenAI(options);
  }
}

// Server only. Callers must have authorized access to the repository or audio file.
export async function externalMediaModel(
  identifier: string,
  supabase: SupabaseClient,
  abortSignal?: AbortSignal,
) {
  const connection = await getExternalAIModelConnection(
    { identifier },
    {
      abortSignal,
      supabase,
    },
  );
  if (connection.type === "external_llm_v1")
    throw new Error("INVALID_MEDIA_MODEL");
  const provider = mediaProvider(connection.config, connection.apiKey);
  if (connection.type === "external_embedding_v1") {
    // Providers specialize their generic model IDs differently. Stored IDs are strings.
    const embeddingProvider: Pick<Provider, "embeddingModel"> = provider;
    return {
      type: connection.type,
      model: embeddingProvider.embeddingModel(connection.config.modelId),
      dimensions: connection.config.embeddingVectorSize,
    };
  }
  return {
    type: connection.type,
    model: provider.transcription(connection.config.modelId),
  };
}
