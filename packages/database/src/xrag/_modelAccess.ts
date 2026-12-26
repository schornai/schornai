import type { AIModel } from "../aiModel/_types.ts";
import type { ExternalModelType } from "../aiModel/_schema.ts";
import type { UserClaims } from "../auth/_types.ts";
import { isExternalAIModel } from "../aiModel/_types.ts";
import { ollamaAliases } from "../aiModel/canonicalOllamaName.ts";

/** Existing agents may omit the default tag. Preserve their original
 * references in the resource while selecting the matching local archive. */
export function findXRAGModel(models: AIModel[], identifier: string) {
  const exact = models.find((model) => model.identifier === identifier);
  if (exact) return exact;
  const aliases = ollamaAliases(identifier);
  return models.find(
    (model) =>
      (model.type === "ollama_llm_v1" ||
        model.type === "ollama_embedding_v1") &&
      aliases.includes(model.identifier),
  );
}

/** Callers already require workspace administration. A model discovered in
 * the Mac user's library is private. Once the package contains verified
 * bytes, a later outage must not prevent an authorized download. */
export function canExportXRAGModel(
  model: AIModel,
  claims: UserClaims,
  stage: "source" | "packaged" = "source",
): model is Exclude<AIModel, { type: ExternalModelType }> {
  return (
    !isExternalAIModel(model) &&
    (model.type === "mlx_whisper_v1" ||
      !model.config.discovered ||
      (claims === "admin" &&
        (stage === "packaged" ||
          (model.config.availability === "available" &&
            Boolean(model.config.digest)))))
  );
}
