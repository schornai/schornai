import {
  captureVersion,
  publishChange,
} from "@schornio/aibox-database/storage/_utils/repositoryHistory";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { getDocumentContent } from "@schornio/aibox-database/storage/getDocumentContent";
import { recoverFileText } from "@schornio/aibox-database/storage/recoverFileText";
import { transcriptionToText } from "@schornio/aibox-database/storage/transcriptionToText";
import { withStorageFileLock } from "@schornio/aibox-database/storage/withStorageFileLock";
import { ServerRealtimeProvider } from "@schornio/aibox-realtime/server/ServerRealtimeProvider";
import { ServerRealtimeWebsocketProvider } from "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider";
import { TaskQueue } from "@schornio/aibox-realtime/documents/taskQueue/TaskQueue";
import { getEnvSafe } from "@schornio/aibox-package-utils/getEnvSafe";
import { getOllamaModelIdentifiers } from "../_utils/getOllamaModelIdentifiers.ts";
import { getDocumentBlob } from "@schornio/aibox-database/storage/getDocumentBlob";
import { StorageRealtimeSession } from "@schornio/aibox-realtime/documents/storage/StorageRealtimeSession";
import { createClientWithClaims } from "@schornio/aibox-database/auth/createClientWithClaims";
import { readFileContent } from "./readFileContent.ts";
import { inspect } from "@schornio/aibox-database/storage/inspect";
import { createIndex } from "@schornio/aibox-database/storage/createIndex";
import { getDocumentRepositoryById } from "@schornio/aibox-database/documentRepositories/getDocumentRepositoryById";

import { saveDocumentContent } from "@schornio/aibox-database/storage/saveDocumentContent";
import {
  fileNeedsProcessing,
  isTextFile,
  textSourceMimeType,
} from "@schornio/aibox-package-utils/getFileTypeLabel";
import { aiboxModelEmbedding } from "@schornio/aibox-realtime/_lib/aiboxModelEmbedding";

export async function processFileWorker({
  token,
  supabaseServiceRole,
  workerIdentifier,
  capabilitiesChanged,
}: {
  token: string;
  supabaseServiceRole: SupabaseClient;
  workerIdentifier: string;
  capabilitiesChanged?: EventTarget;
}) {
  const websocketProvider = new ServerRealtimeWebsocketProvider();
  const serverToken = ServerRealtimeProvider.getServerToken(token);

  const taskQueue = new TaskQueue("process-file", {
    capabilitiesChanged,
    capabilities: async (abortSignal) => [
      ...(await getOllamaModelIdentifiers(
        getEnvSafe("OLLAMA_URL"),
        abortSignal,
      )),
      "router-v1",
    ],
    serverToken,
    websocketProvider,
    workerIdentifier,
  });

  await taskQueue.handleTask(async (claimedTask, requestSignal) => {
    const supabase = await createClientWithClaims(
      claimedTask.parameters.userId,
      claimedTask.parameters.userClaims,
    );
    return withStorageFileLock(
      claimedTask.parameters.storage,
      claimedTask.parameters.path,
      supabase,
      requestSignal,
      async (abortSignal) => {
        await using storageSession = new StorageRealtimeSession({
          abortSignal,
          serverToken: `Worker ${token}`,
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

        await recoverFileText(claimedTask.parameters.path, storageSession);
        const useSavedContent =
          claimedTask.parameters.useSavedContent ||
          claimedTask.parameters.reuseContent;
        const [fileObject, blob] = await Promise.all([
          inspect(claimedTask.parameters.path, storageSession),
          useSavedContent
            ? Promise.resolve(undefined)
            : getDocumentBlob(claimedTask.parameters.path, storageSession),
        ]);

        if (!fileObject || !fileObject.file || (!blob && !useSavedContent)) {
          if (fileObject) {
            storageSession.logAction({
              message: "File has no content",
              state: "error",
              target: fileObject,
            });
          }

          throw new Error();
        }

        storageSession.logAction({ state: "processing", target: fileObject });
        try {
          const savedContent = useSavedContent
            ? await getDocumentContent(fileObject.path, storageSession)
            : undefined;
          const extract = fileNeedsProcessing(fileObject.path) === "text";
          // Earlier text uploads could carry text/plain for HTML, CSV or SVG.
          // Give Tika the actual format so it does not return the source.
          const source =
            blob && extract && isTextFile(fileObject.path)
              ? blob.slice(0, blob.size, textSourceMimeType(fileObject.path))
              : blob;
          const content = useSavedContent
            ? savedContent?.type === "transcript"
              ? transcriptionToText(savedContent)
              : savedContent?.current
            : extract
              ? await readFileContent(source!, abortSignal)
              : isTextFile(fileObject.path)
                ? await source!.text()
                : undefined;

          if (content !== undefined) {
            const previous =
              !useSavedContent &&
              fileObject.readableContent === "text" &&
              storageSession.storage.type === "documentRepository"
                ? await getDocumentContent(fileObject.path, storageSession)
                : undefined;
            const changing =
              previous?.type === "markdown" && previous.current !== content;
            if (changing) await captureVersion(storageSession, fileObject.path);
            const saved =
              useSavedContent ||
              (await saveDocumentContent(
                fileObject,
                { current: content, type: "markdown" },
                storageSession,
              ));

            if (saved === false)
              throw new Error("Unable to save extracted content.");

            if (changing) await publishChange(storageSession, fileObject.path);
            if (storageSession.storage.type === "documentRepository") {
              const documentRepository = await getDocumentRepositoryById(
                storageSession.storage.documentRepositoryId,
                { abortSignal, supabase },
              );

              await createIndex(
                fileObject,
                content,
                documentRepository,
                storageSession,
                {
                  abortSignal,
                  embeddingModel: (modelId) =>
                    aiboxModelEmbedding(modelId, {
                      supabaseServiceRole,
                      serverToken,
                      websocketProvider,
                    }),
                  supabase,
                },
              );
            }
            storageSession.logAction({
              state: "created",
              target: fileObject,
              content: savedContent ?? {
                current: content,
                type: "markdown",
              },
            });
          } else {
            throw new Error("Unable to extract file content");
          }
        } catch (error) {
          storageSession.logAction({
            state: "error",
            target: fileObject,
            message: String(error),
          });
          throw error;
        }
        return undefined;
      },
    );
  });
}
