"use server";
import { revalidatePath } from "next/cache";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/createSupabaseServiceRoleClient";
import { installRepositoryFile } from "@schornio/aibox-package-database/storage/installRepositoryFile";
import { withStorageFileLock } from "@schornio/aibox-package-database/storage/withStorageFileLock";
import { StorageRealtimeSession } from "@schornio/aibox-realtime/documents/storage/StorageRealtimeSession";

import { getRealtimeServerToken } from "@schornio/aibox-realtime/server/getRealtimeServerToken";

import { createStorageProcessingTask } from "@schornio/aibox-realtime/documents/storage/createStorageProcessingTask";
import { ServerRealtimeProvider } from "@schornio/aibox-realtime/server/ServerRealtimeProvider";
import { ServerRealtimeWebsocketProvider } from "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider";
import { addTask } from "@schornio/aibox-realtime/documents/taskQueue/addTask";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { getTaskQueueDocumentName } from "@schornio/aibox-realtime/documents/taskQueue/_utils";
import { authorizeStorageMutation } from "@/lib/authorizeStorageMutation";
import { serverActionClient } from "@/lib/serverActionClient";
import { storageSchema } from "@schornio/aibox-package-database/storage/_schemas";
import { requireStorageAccess } from "@schornio/aibox-package-database/storage/requireStorageAccess";
import { validateStoragePath } from "@schornio/aibox-package-database/storage/validatePath";
import { findActiveFileTask } from "@schornio/aibox-realtime/documents/storage/findActiveFileTask";
import { z } from "zod/mini";

export const storageQueueProcessFiles = serverActionClient
  .inputSchema(
    z.object({
      filePaths: z.array(z.string()),
      uploads: z.optional(
        z.array(z.object({ path: z.string(), uploadId: z.uuid() })),
      ),
      storage: storageSchema,
    }),
  )
  .action(async ({ parsedInput: { filePaths, storage, uploads } }) => {
    const supabase = await createSupabaseServerClient();
    const { user, userClaims } = await authorizeStorageMutation(
      storage,
      supabase,
    );
    await requireStorageAccess(storage, "write", { supabase });
    const staged =
      storage.type === "documentRepository" && uploads
        ? new Map(uploads.map(({ path, uploadId }) => [path, uploadId]))
        : undefined;
    const paths = new Set(
      staged ? filePaths : filePaths.map((path) => validateStoragePath(path)),
    );

    const serverToken = getRealtimeServerToken();
    const websocketProvider = new ServerRealtimeWebsocketProvider();

    await using taskQueue = new ServerRealtimeProvider({
      documentName: getTaskQueueDocumentName(),
      serverToken,
      websocketProvider,
    });
    await taskQueue.waitForSynced();

    const skippedPaths: string[] = [];
    const alreadyQueuedPaths: string[] = [];
    const failedPaths: string[] = [];
    let installed = false;
    for (const inputPath of paths) {
      try {
        const path = staged ? validateStoragePath(inputPath) : inputPath;
        if (findActiveFileTask(taskQueue.document, storage, path)) {
          if (staged) failedPaths.push(inputPath);
          else alreadyQueuedPaths.push(path);
          continue;
        }
        if (staged) {
          const uploadId = staged.get(inputPath);
          if (!uploadId) throw new Error("UPLOAD_NOT_FOUND");
          await withStorageFileLock(
            storage,
            path,
            supabase,
            AbortSignal.timeout(300000),
            async (abortSignal) => {
              if (findActiveFileTask(taskQueue.document, storage, path))
                throw new Error("FILE_PROCESSING_IN_PROGRESS");
              await using session = new StorageRealtimeSession({
                storage,
                supabaseStorage: supabase.storage,
                serverToken,
                websocketProvider,
                abortSignal,
                history: {
                  supabase,
                  userId: user.id,
                  createServiceClient: createSupabaseServiceRoleClient,
                },
              });
              if (!(await installRepositoryFile(session, { path, uploadId })))
                throw new Error("FILE_ALREADY_EXISTS");
              installed = true;
            },
          );
        }
        const task = await createStorageProcessingTask(
          { path, storage, userClaims, userId: user.id },
          { supabase },
        );
        if (task) addTask(taskQueue.document, task);
        else skippedPaths.push(path);
      } catch (error) {
        if (!staged) throw error;
        failedPaths.push(inputPath);
      }
    }
    if (installed)
      revalidatePath(
        "/app/documents/[documentRepositoryId]/files/[[...path]]",
        "page",
      );
    await taskQueue.waitForSynced();
    return { skippedPaths, alreadyQueuedPaths, failedPaths };
  });
