import type { AIModel } from "@schornio/aibox-package-database/aiModel/_types";
import type { getModelUsage } from "@schornio/aibox-package-database/aiModel/getModelUsage";
import { providers } from "./providers";

export function toModelSummary(
  model: AIModel,
  { includeConnectionDetails = false } = {},
) {
  return {
    description: model.description,
    id: model.id,
    identifier: model.identifier,
    name: model.name,
    type: model.type,
    ...((model.type === "ollama_llm_v1" ||
      model.type === "ollama_embedding_v1") && {
      ollama: {
        availability: model.config.availability,
        discovered: model.config.discovered,
        ...(includeConnectionDetails && { digest: model.config.digest }),
      },
    }),
    contextSize:
      "contextSize" in model.config ? model.config.contextSize : undefined,
    embeddingVectorSize:
      "embeddingVectorSize" in model.config
        ? model.config.embeddingVectorSize
        : undefined,
    featureThinking:
      "featureThinking" in model.config
        ? model.config.featureThinking
        : undefined,
    featureTools:
      "featureTools" in model.config ? model.config.featureTools : undefined,
    featureVision:
      "featureVision" in model.config ? model.config.featureVision : undefined,
    fileSystemIdentifier:
      "fileSystemIdentifier" in model.config
        ? model.config.fileSystemIdentifier
        : undefined,
    ...(includeConnectionDetails && {
      baseUrl: "baseUrl" in model.config ? model.config.baseUrl : undefined,
      ...("region" in model.config ? { region: model.config.region } : {}),
      modelId: "modelId" in model.config ? model.config.modelId : undefined,
      provider: "provider" in model.config ? model.config.provider : undefined,
    }),
  };
}
export type ModelSummary = ReturnType<typeof toModelSummary>;

export type ModelDetail = ModelSummary & {
  usage?: Awaited<ReturnType<typeof getModelUsage>>;
};

export type RemovableModel = Pick<
  ModelDetail,
  "name" | "id" | "type" | "ollama" | "usage" | "identifier"
>;

export function isOllamaModel(model: Pick<ModelSummary, "type">) {
  return model.type === "ollama_llm_v1" || model.type === "ollama_embedding_v1";
}

export function canRemoveModel(model: RemovableModel) {
  return !isOllamaModel(model) || Boolean(model.ollama?.digest && model.usage);
}

export function modelProvider(model: ModelSummary) {
  if (isOllamaModel(model)) return "Ollama";
  if (model.type === "mlx_whisper_v1") return "MLX";
  return model.provider && providers[model.provider].name;
}

export function modelType(model: ModelSummary) {
  switch (model.type) {
    case "external_llm_v1":
      return "ollama_llm_v1";
    case "external_embedding_v1":
      return "ollama_embedding_v1";
    case "external_transcription_v1":
      return "mlx_whisper_v1";
    default:
      return model.type;
  }
}
