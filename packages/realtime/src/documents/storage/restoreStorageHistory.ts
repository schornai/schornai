import type { Storage } from "@schornio/aibox-database/storage/_types";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import type { UserClaims } from "@schornio/aibox-database/auth/_types";
import { requireStorageAccess } from "@schornio/aibox-database/storage/requireStorageAccess";
import { validateStoragePath } from "@schornio/aibox-database/storage/validatePath";
import { withStorageFileLock } from "@schornio/aibox-database/storage/withStorageFileLock";
import { installRepositoryFile } from "@schornio/aibox-database/storage/installRepositoryFile";
import { getCurrentUser } from "@schornio/aibox-database/user/getCurrentUser";
import { getCurrentUserClaims } from "@schornio/aibox-database/user/getCurrentUserClaims";
import { ServerRealtimeProvider } from "../../server/ServerRealtimeProvider.ts";
import type { ServerRealtimeWebsocketProvider } from "../../server/ServerRealtimeWebsocketProvider.ts";
import { StorageRealtimeSession } from "./StorageRealtimeSession.ts";
import { findActiveFileTask } from "./findActiveFileTask.ts";
import { createStorageProcessingTask } from "./createStorageProcessingTask.ts";
import { getTaskQueueDocumentName } from "../taskQueue/_utils.ts";
import { addTask } from "../taskQueue/addTask.ts";

export async function restoreStorageHistory(
  storage: Storage,
  options: {
    id: string;
    path: string;
    supabase: SupabaseClient;
    createServiceClient: () => SupabaseClient;
    authenticatedUser?: { userId: string; userClaims: UserClaims };
    agentId?: string;
    websocketProvider: ServerRealtimeWebsocketProvider;
    serverToken: `Worker ${string}`;
  },
): Promise<{ path: string; conflict?: boolean; indexQueued?: boolean }> {
  const {
    supabase,
    createServiceClient,
    authenticatedUser,
    websocketProvider,
    serverToken,
    agentId,
  } = options;
  const path = validateStoragePath(options.path);
  if (storage.type !== "documentRepository")
    throw new Error("REPOSITORY_REQUIRED");
  await requireStorageAccess(storage, "write", {
    supabase,
    authenticatedClaims: authenticatedUser?.userClaims,
  });
  const identity = authenticatedUser ?? {
    userId: (await getCurrentUser({ supabaseAuth: supabase.auth })).id,
    userClaims: await getCurrentUserClaims({ supabaseAuth: supabase.auth }),
  };
  const abortSignal = AbortSignal.timeout(300000);
  await using queue = new ServerRealtimeProvider({
    documentName: getTaskQueueDocumentName(),
    serverToken,
    websocketProvider,
    disposalAbortSignal: abortSignal,
  });
  await queue.waitForSynced({ abortSignal });
  const file = await withStorageFileLock(
    storage,
    path,
    supabase,
    abortSignal,
    async (signal) => {
      if (findActiveFileTask(queue.document, storage, path))
        throw new Error("FILE_PROCESSING_IN_PROGRESS");
      await using session = new StorageRealtimeSession({
        storage,
        supabaseStorage: supabase.storage,
        abortSignal: signal,
        serverToken,
        websocketProvider,
        history: {
          supabase,
          createServiceClient,
          userId: identity.userId,
          agentId,
        },
      });
      return await installRepositoryFile(session, {
        path,
        versionId: options.id,
      });
    },
  );
  if (!file) return { path, conflict: true };
  try {
    const task = await createStorageProcessingTask(
      {
        storage,
        path,
        ...identity,
        agentId,
        useSavedContent: !!file.readableContent,
      },
      { supabase },
    );
    if (!task) return { path };
    addTask(queue.document, task);
    await queue.waitForSynced({ abortSignal });
    return { path, indexQueued: true };
  } catch {
    return { path, indexQueued: false };
  }
}
