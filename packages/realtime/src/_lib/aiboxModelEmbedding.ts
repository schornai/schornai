import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { APICallError, embedMany } from "ai";
import { externalMediaModel } from "../models/externalMediaModel.ts";
import type { EmbeddingModelV4 } from "../documents/modelDoEmbed/_types.ts";
import { ServerRealtimeProvider } from "../server/ServerRealtimeProvider.ts";
import type { ServerRealtimeWebsocketProvider } from "../server/ServerRealtimeWebsocketProvider.ts";
import { getAIModelByOllamaIdentifier } from "@schornio/aibox-database/aiModel/getAIModelByOllamaIdentifier";
import { getModelDoEmbed } from "../documents/modelDoEmbed/getModelDoEmbed.ts";
import { getModelDoEmbedDocumentName } from "../documents/modelDoEmbed/_utils.ts";
import { runTask } from "../documents/taskQueue/runTask.ts";
import { setModelDoEmbedParameters } from "../documents/modelDoEmbed/setModelDoEmbedParameters.ts";

export function aiboxModelEmbedding(
  modelId: string,
  {
    serverToken,
    websocketProvider,
    supabaseServiceRole,
  }: {
    supabaseServiceRole: SupabaseClient;
    serverToken: `Worker ${string}`;
    websocketProvider: ServerRealtimeWebsocketProvider;
  },
): EmbeddingModelV4 {
  let connectionPromise: ReturnType<typeof externalMediaModel> | undefined;
  let useNativeDimensions = false;
  return {
    async doEmbed({ abortSignal, ...options }) {
      if (modelId.startsWith("external:")) {
        connectionPromise ??= externalMediaModel(
          modelId,
          supabaseServiceRole,
          abortSignal,
        ).catch((error) => {
          connectionPromise = undefined;
          abortSignal?.throwIfAborted();
          throw error;
        });
        const connection = await connectionPromise;
        if (connection.type !== "external_embedding_v1")
          throw new Error("INVALID_EMBEDDING_MODEL");
        try {
          const embedBatch = (dimensions?: number) =>
            embedMany({
              model: connection.model,
              values: options.values,
              dimensions,
              abortSignal,
              maxRetries: 0,
            });
          const dimensions = useNativeDimensions
            ? undefined
            : connection.dimensions;
          const { embeddings, usage } = await embedBatch(dimensions).catch(
            (error) => {
              // Fixed-width models may reject the optional dimensions parameter.
              if (
                dimensions === undefined ||
                !APICallError.isInstance(error) ||
                (error.statusCode !== 400 && error.statusCode !== 422) ||
                !/dimension/i.test(error.message)
              )
                throw error;
              useNativeDimensions = true;
              return embedBatch();
            },
          );
          if (
            embeddings.length !== options.values.length ||
            embeddings.some(
              (vector) =>
                vector.length !== connection.dimensions ||
                vector.some((value) => !Number.isFinite(value)),
            )
          )
            throw new Error();
          return { embeddings, usage, warnings: [] };
        } catch {
          abortSignal?.throwIfAborted();
          throw new Error("EXTERNAL_EMBEDDING_FAILED");
        }
      }
      // A missing model has no eligible worker. Fail before reserving a document
      // or blocking the sole file-processing slot on an unclaimable task.
      const model = await getAIModelByOllamaIdentifier(modelId, {
        abortSignal,
        supabase: supabaseServiceRole,
      });
      if (
        model.type !== "ollama_embedding_v1" ||
        (model.config.availability && model.config.availability !== "available")
      )
        throw new Error("LOCAL_MODEL_UNAVAILABLE");
      const modelDoEmbedDocumentId = crypto.randomUUID();

      await using modelDoEmbed = new ServerRealtimeProvider({
        documentName: getModelDoEmbedDocumentName({
          id: modelDoEmbedDocumentId,
        }),
        serverToken,
        websocketProvider,
      });

      setModelDoEmbedParameters(modelDoEmbed.document, options);
      await modelDoEmbed.waitForSynced();

      await runTask(
        "model-do-embed",
        { modelDoEmbedDocumentId, modelId, ...options },
        [modelId],
        {
          abortSignal,
          serverToken,
          websocketProvider,
        },
      );
      await modelDoEmbed.waitForSynced();

      const { embeddings, warnings, ...result } = getModelDoEmbed(
        modelDoEmbed.document,
      ).result.getObject();

      if (!embeddings) {
        throw new Error("doEmbed result -> no embeddings");
      }

      return { ...result, embeddings, warnings: warnings ?? [] };
    },
    maxEmbeddingsPerCall: 2048,
    modelId,
    provider: "aibox",
    specificationVersion: "v4",
    supportsParallelCalls: true,
  };
}
