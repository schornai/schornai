import type { SupabaseClient } from "../_shared/_types.ts";
import { getAIModelById } from "../aiModel/getAIModelById.ts";
import { getSystemConfig } from "./getSystemConfig.ts";
import { trySync } from "@schornio/aibox-package-utils/trySync";
import { z } from "zod/mini";

const defaultModelSchema = z.object({
  modelIdentifier: z.string(),
  version: z.literal("default-model-v2"),
});

export async function getDefaultModel({
  supabase,
}: {
  supabase: SupabaseClient;
}): Promise<z.infer<typeof defaultModelSchema> | undefined> {
  const defaultConfigString = await getSystemConfig("defaultModel", {
    supabase,
  });

  const { data: parsedDefaultModelConfig } = trySync(
    () => JSON.parse(defaultConfigString ?? "") as unknown,
  );

  const { data: defaultModel } = defaultModelSchema.safeParse(
    parsedDefaultModelConfig,
  );

  if (!defaultModel) {
    const legacyDefaultModelId = await getSystemConfig("defaultOllamaModelId", {
      supabase,
    });

    if (legacyDefaultModelId) {
      const model = await getAIModelById(legacyDefaultModelId, { supabase });
      return {
        modelIdentifier: model.identifier,
        version: "default-model-v2",
      };
    }
  }

  return defaultModel;
}
