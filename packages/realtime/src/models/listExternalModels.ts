import type {
  ExternalModelProvider,
  ExternalModelType,
} from "@schornio/aibox-package-database/aiModel/_schema";
import { externalModelInputSchema } from "@schornio/aibox-package-database/aiModel/externalModelInputSchema";
import { z } from "zod";

export type DiscoveredModel = {
  id: string;
  name: string;
  contextSize?: number;
};

// Reject malformed pages and cursors. Validate rows individually so an unusable
// entry does not hide other models, and stop parsing at the catalog limit.
const catalogPage = z.object({ data: z.array(z.unknown()) });
const anthropicPage = catalogPage
  .extend({
    has_more: z.boolean().optional(),
    last_id: z.string().nullish(),
  })
  .refine((page) => !page.has_more || !!page.last_id);
const googlePage = z.object({
  models: z.array(z.unknown()),
  nextPageToken: z.string().nullish(),
});
const foundationPage = z.object({ modelSummaries: z.array(z.unknown()) });
const profilePage = z.object({
  inferenceProfileSummaries: z.array(z.unknown()),
  nextToken: z.string().nullish(),
});

// Only offer identifiers and context limits the registration form can save.
const modelId = externalModelInputSchema.shape.modelId;
const optionalContext =
  externalModelInputSchema.shape.contextSize.catch(undefined);
const optionalName = z
  .string()
  .trim()
  .min(1)
  .transform((name) => name.slice(0, 500))
  .nullish()
  .catch(undefined);
const displayNames = { displayName: optionalName, display_name: optionalName };
const catalogModel = z.object({
  ...displayNames,
  id: modelId,
  max_context_length: optionalContext,
  max_input_tokens: optionalContext,
});
const googleModel = z.object({
  ...displayNames,
  inputTokenLimit: optionalContext,
  name: z
    .string()
    .transform((name) => name.replace(/^models\//, ""))
    .pipe(modelId),
  supportedGenerationMethods: z.array(z.string()).nullish(),
});
const foundationModel = z.object({
  inferenceTypesSupported: z.array(z.string()),
  modelId,
  modelName: optionalName,
});
const inferenceProfile = z.object({
  inferenceProfileId: modelId,
  inferenceProfileName: optionalName,
  models: z.array(z.object({ modelArn: z.string().nullish() })),
  status: z.literal("ACTIVE"),
});

function parsePage(provider: ExternalModelProvider, body: unknown) {
  if (provider === "google") {
    const page = googlePage.parse(body);
    return { next: page.nextPageToken, rows: page.models };
  }
  if (provider === "antropic") {
    const page = anthropicPage.parse(body);
    return { next: page.has_more ? page.last_id : undefined, rows: page.data };
  }
  return { next: undefined, rows: catalogPage.parse(body).data };
}

function parseModel(
  provider: ExternalModelProvider,
  modelType: ExternalModelType | undefined,
  value: unknown,
): DiscoveredModel | undefined {
  let id: string;
  let name: string | null | undefined;
  let contextSize: number | null | undefined;
  if (provider === "google") {
    const row = googleModel.safeParse(value).data;
    if (!row) return;
    if (
      modelType !== "external_transcription_v1" &&
      !row.supportedGenerationMethods?.includes(
        modelType === "external_embedding_v1"
          ? "embedContent"
          : "generateContent",
      )
    )
      return;
    id = row.name;
    name = row.display_name ?? row.displayName;
    contextSize = row.inputTokenLimit;
  } else {
    const row = catalogModel.safeParse(value).data;
    if (!row) return;
    id = row.id;
    name = row.display_name ?? row.displayName;
    if (provider === "antropic") contextSize = row.max_input_tokens;
    if (provider === "mistral") contextSize = row.max_context_length;
  }
  return {
    id,
    name: name ?? id,
    ...(contextSize ? { contextSize } : {}),
  };
}

export async function listExternalModels(input: {
  provider: ExternalModelProvider;
  modelType?: ExternalModelType;
  baseUrl: string;
  apiKey: string;
  region?: string;
}) {
  // Azure's model catalog does not list the user's deployment names.
  if (input.provider === "openai-azure")
    return { manual: true, models: [] as DiscoveredModel[] };
  const headers: Record<string, string> = {};
  if (input.provider === "antropic") {
    headers["x-api-key"] = input.apiKey;
    headers["anthropic-version"] = "2023-06-01";
  } else if (input.provider === "google")
    headers["x-goog-api-key"] = input.apiKey;
  else if (input.apiKey) headers.Authorization = `Bearer ${input.apiKey}`;
  const models = new Map<string, DiscoveredModel>();
  let cursor: string | undefined;
  try {
    if (input.provider === "antropic-aws") {
      if (!input.region || !/^[a-z]{2}(?:-[a-z]+)+-\d+$/.test(input.region))
        throw new Error();
      const base = `https://bedrock.${input.region}.amazonaws.com`;
      const request = async (path: string) => {
        const response = await fetch(`${base}${path}`, {
          headers,
          redirect: "error",
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new Error();
        return response.json();
      };
      const body = foundationPage.parse(
        await request(
          "/foundation-models?byProvider=Anthropic&byOutputModality=TEXT",
        ),
      );
      for (const value of body.modelSummaries) {
        const row = foundationModel.safeParse(value).data;
        if (row?.inferenceTypesSupported.includes("ON_DEMAND"))
          models.set(row.modelId, {
            id: row.modelId,
            name: row.modelName ?? row.modelId,
          });
      }
      for (let page = 0; page < 10; page++) {
        const profiles = profilePage.parse(
          await request(
            `/inference-profiles?maxResults=100${cursor ? `&nextToken=${encodeURIComponent(cursor)}` : ""}`,
          ),
        );
        for (const value of profiles.inferenceProfileSummaries) {
          const row = inferenceProfile.safeParse(value).data;
          if (
            row?.models.some((model) => model.modelArn?.includes("anthropic."))
          )
            models.set(row.inferenceProfileId, {
              id: row.inferenceProfileId,
              name: row.inferenceProfileName ?? row.inferenceProfileId,
            });
        }
        if (!profiles.nextToken || profiles.nextToken === cursor) break;
        cursor = profiles.nextToken;
      }
      return {
        manual: false,
        models: [...models.values()].sort((a, b) => a.id.localeCompare(b.id)),
      };
    }
    for (let page = 0; page < 10; page++) {
      const url = new URL(`${input.baseUrl.replace(/\/+$/, "")}/models`);
      if (cursor)
        url.searchParams.set(
          input.provider === "google" ? "pageToken" : "after_id",
          cursor,
        );
      const response = await fetch(url, {
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error();
      const { rows, next } = parsePage(input.provider, await response.json());
      for (const row of rows) {
        const model = parseModel(input.provider, input.modelType, row);
        if (model) models.set(model.id, model);
        if (models.size >= 2000) break;
      }
      if (!next || next === cursor || models.size >= 2000) break;
      cursor = next;
    }
    return {
      manual: false,
      models: [...models.values()].sort((a, b) => a.id.localeCompare(b.id)),
    };
  } catch {
    // Never return upstream bodies, URLs, or errors containing credentials.
    throw new Error("MODEL_DISCOVERY_FAILED");
  }
}
