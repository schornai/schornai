import { z } from "zod";
import {
  externalModelProviderSchema,
  externalModelTypes,
  embeddingVectorSizeSchema,
  supportsExternalMediaModels,
} from "./_schema.ts";

const externalModelFields = z.object({
  modelType: z.enum(externalModelTypes).optional(),
  embeddingVectorSize: embeddingVectorSizeSchema.optional(),
  provider: externalModelProviderSchema.default("openai-compatible"),
  region: z
    .string()
    .regex(/^[a-z]{2}(?:-[a-z]+)+-\d+$/)
    .optional(),
  contextSize: z
    .number()
    .int()
    .positive()
    .max(2147483647)
    .nullable()
    .optional(),
  name: z.string().trim().min(1).max(500),
  modelId: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .regex(/^[^\r\n]+$/),
  baseUrl: z
    .string()
    .trim()
    .max(500)
    .url()
    .refine((value) => {
      let url: URL;
      try {
        url = new URL(value);
      } catch {
        return false;
      }
      return (
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash
      );
    })
    .transform((value) => value.replace(/\/+$/, "")),
  apiKey: z
    .string()
    .trim()
    .max(4096)
    .regex(/^[^\r\n]*$/),
});

export const externalModelDiscoverySchema = externalModelFields.omit({
  contextSize: true,
  embeddingVectorSize: true,
});
export const externalModelInputSchema = externalModelFields
  .refine(
    ({ modelType = "external_llm_v1", provider }) =>
      modelType === "external_llm_v1" || supportsExternalMediaModels(provider),
    { path: ["modelType"], message: "UNSUPPORTED_MODEL_TYPE" },
  )
  .refine(
    ({ modelType, embeddingVectorSize }) =>
      (modelType === "external_embedding_v1") ===
      (embeddingVectorSize !== undefined),
    {
      path: ["embeddingVectorSize"],
      message: "INVALID_EMBEDDING_CONFIGURATION",
    },
  )
  .refine(
    ({ modelType = "external_llm_v1", contextSize }) =>
      modelType === "external_llm_v1" || contextSize == null,
    { path: ["contextSize"], message: "INVALID_CONTEXT_SIZE" },
  )
  .refine(
    (value) => value.provider !== "antropic-aws" || Boolean(value.region),
    { path: ["region"], message: "REGION_REQUIRED" },
  );
