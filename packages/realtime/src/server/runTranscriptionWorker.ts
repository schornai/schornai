import {
  captureVersion,
  publishChange,
} from "@schornio/aibox-database/storage/_utils/repositoryHistory";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { withStorageFileLock } from "@schornio/aibox-database/storage/withStorageFileLock";
/* eslint-disable no-console */
import { ServerRealtimeProvider } from "@schornio/aibox-realtime/server/ServerRealtimeProvider";
import { ServerRealtimeWebsocketProvider } from "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider";
import { StorageRealtimeSession } from "@schornio/aibox-realtime/documents/storage/StorageRealtimeSession";
import { TaskQueue } from "@schornio/aibox-realtime/documents/taskQueue/TaskQueue";
import { createClientWithClaims } from "@schornio/aibox-database/auth/createClientWithClaims";
import { createDocumentTranscription } from "@schornio/aibox-database/storage/createDocumentTranscription";
import { getAIModelByIdentifier } from "@schornio/aibox-database/aiModel/getAIModelByIdentifier";
import { getDocumentBlob } from "@schornio/aibox-database/storage/getDocumentBlob";
import { getDocumentContent } from "@schornio/aibox-database/storage/getDocumentContent";
import { inspect } from "@schornio/aibox-database/storage/inspect";
import { createIndex } from "@schornio/aibox-database/storage/createIndex";
import { transcriptionToText } from "@schornio/aibox-database/storage/transcriptionToText";
import { getDocumentRepositoryById } from "@schornio/aibox-database/documentRepositories/getDocumentRepositoryById";
import { aiboxModelEmbedding } from "@schornio/aibox-realtime/_lib/aiboxModelEmbedding";
import type { StorageTranscription } from "@schornio/aibox-database/storage/_types";
import type { TaskTypeTranscribe } from "../documents/taskQueue/_types.ts";

export type TranscriptionRequest = Pick<
  TaskTypeTranscribe["parameters"],
  "modelIdentifier" | "modelPrompt" | "retryLevel"
> & {
  abortSignal: AbortSignal;
  file: Blob;
  voiceMode?: "validate" | "transcribe";
};

export async function runTranscriptionWorker({
  token,
  supabaseServiceRole,
  workerIdentifier,
  abortSignal,
  capabilities,
  modelType,
  transcribe,
}: {
  token: string;
  supabaseServiceRole: SupabaseClient;
  workerIdentifier: string;
  abortSignal?: AbortSignal;
  capabilities: ConstructorParameters<typeof TaskQueue>[1]["capabilities"];
  modelType: "mlx_whisper_v1" | "external_transcription_v1";
  transcribe: (request: TranscriptionRequest) => Promise<StorageTranscription>;
}) {
  const websocketProvider = new ServerRealtimeWebsocketProvider();
  const serverToken = ServerRealtimeProvider.getServerToken(token);

  const taskQueue = new TaskQueue("transcribe", {
    capabilities,
    serverToken,
    websocketProvider,
    workerIdentifier,
  });

  await taskQueue.handleTask(
    async (claimedTask, requestSignal) => {
      console.log("Init transcriptor");

      const supabase = await createClientWithClaims(
        claimedTask.parameters.userId,
        claimedTask.parameters.userClaims,
      ).catch(() => {
        const message =
          "Transcriber could not initialize user authorization. Check the worker JWT signing configuration and user claims.";
        console.error(message, { taskId: claimedTask.id });
        throw new Error(message);
      });

      return withStorageFileLock(
        claimedTask.parameters.storage,
        claimedTask.parameters.path,
        supabase,
        requestSignal,
        async (abortSignal) => {
          await using storageSession = new StorageRealtimeSession({
            abortSignal,
            serverToken,
            storage: claimedTask.parameters.storage,
            history: {
              supabase,
              createServiceClient: () => supabaseServiceRole,
              userId: claimedTask.parameters.userId,
              agentId: claimedTask.parameters.agentId,
            },
            supabaseStorage: supabase.storage,
            websocketProvider,
          });

          const target = await inspect(
            claimedTask.parameters.path,
            storageSession,
          );

          if (!(target && target.file)) {
            const errorMessage = `transcribeWorker: File not found: "${claimedTask.parameters.path}"`;
            console.error(errorMessage);
            throw new Error(errorMessage);
          }

          console.log("Setup task complete");
          storageSession.logAction({ state: "processing", target });
          try {
            const [file, model] = await Promise.all([
              getDocumentBlob(target.path, storageSession),
              getAIModelByIdentifier(claimedTask.parameters.modelIdentifier, {
                abortSignal,
                supabase,
              }),
            ]);

            if (!file) {
              const errorMessage = `transcribeWorker: Cannot get file content: "${claimedTask.parameters.path}"`;
              console.error(errorMessage);
              throw new Error(errorMessage);
            }

            if (model.type !== modelType) {
              const errorMessage = `transcribeWorker: Unexpected transcription model type: "${claimedTask.parameters.modelIdentifier}"`;
              console.error(errorMessage);
              throw new Error(errorMessage);
            }

            console.log("Start transcription");
            console.time("Transcription finished");

            // Read under the file lease so a voice send preserves corrections
            // committed while its transcription job was waiting.
            const saved = claimedTask.parameters.voiceMessage
              ? await getDocumentContent(target.path, storageSession)
              : undefined;
            const transcription = await transcribe({
              abortSignal,
              file,
              voiceMode: claimedTask.parameters.voiceMessage
                ? saved?.type === "transcript"
                  ? "validate"
                  : "transcribe"
                : undefined,
              modelIdentifier:
                model.type === "mlx_whisper_v1"
                  ? model.config.fileSystemIdentifier
                  : model.identifier,
              modelPrompt: claimedTask.parameters.modelPrompt,
              retryLevel: claimedTask.parameters.retryLevel,
            });

            console.timeEnd("Transcription finished");

            if (saved?.type === "transcript") {
              storageSession.logAction({
                state: "created",
                target,
                content: saved,
              });
              return;
            }
            const replacing =
              target.readableContent === "transcript" &&
              storageSession.storage.type === "documentRepository";
            if (replacing) await captureVersion(storageSession, target.path);
            await createDocumentTranscription(
              target,
              transcription,
              storageSession,
            );
            if (replacing) await publishChange(storageSession, target.path);
            if (storageSession.storage.type === "documentRepository") {
              const repository = await getDocumentRepositoryById(
                storageSession.storage.documentRepositoryId,
                { abortSignal, supabase },
              );
              await createIndex(
                target,
                transcriptionToText(transcription),
                repository,
                storageSession,
                {
                  abortSignal,
                  supabase,
                  embeddingModel: (modelId) =>
                    aiboxModelEmbedding(modelId, {
                      supabaseServiceRole,
                      serverToken,
                      websocketProvider,
                    }),
                },
              );
            }
            storageSession.logAction({
              state: "created",
              target,
              content: { ...transcription, type: "transcript" },
            });
          } catch (error) {
            console.error("Unknown error", String(error));
            storageSession.logAction({
              message: String(error),
              state: "error",
              target,
            });
            throw error;
          }
        },
      );
    },
    { abortSignal },
  );
}
