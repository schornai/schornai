import { documentLink, documentLinkHint } from "../tools/documentLink.ts";
import type { DocumentRepositorySearchResult } from "@schornio/aibox-database/documentRepositories/_types";
import { listStorageHistory } from "@schornio/aibox-database/storage/listStorageHistory";
import { compareStorageVersions } from "@schornio/aibox-database/storage/compareStorageVersions";
import { restoreStorageHistory } from "../documents/storage/restoreStorageHistory.ts";
import { limitPlatformClaims } from "@schornio/aibox-database/mcp/platformAccess";
import { getWorkspaces } from "@schornio/aibox-database/workspace/getWorkspaces";
import {
  storageSchema,
  transcriptionSegmentSchema,
} from "@schornio/aibox-database/storage/_schemas";
import type { Storage } from "@schornio/aibox-database/storage/_types";
import { getAgentById } from "@schornio/aibox-database/agent/getAgentById";
import { getTranscriberById } from "@schornio/aibox-database/transcriber/getTranscriberById";
import { withStorageFileLock } from "@schornio/aibox-database/storage/withStorageFileLock";
import { updateTranscriptionSegment } from "@schornio/aibox-database/storage/updateTranscriptionSegment";
import { aiboxModelEmbedding } from "../_lib/aiboxModelEmbedding.ts";
import { StorageRealtimeSession } from "../documents/storage/StorageRealtimeSession.ts";
import { ServerRealtimeProvider } from "../server/ServerRealtimeProvider.ts";
import { getTaskQueueDocumentName } from "../documents/taskQueue/_utils.ts";
import { addTask } from "../documents/taskQueue/addTask.ts";
import { findActiveFileTask } from "../documents/storage/findActiveFileTask.ts";
import { createStorageProcessingTask } from "../documents/storage/createStorageProcessingTask.ts";
import { transferStorageFile } from "../documents/storage/transferStorageFile.ts";
import { createFolder } from "@schornio/aibox-database/storage/createFolder";
import { createFile } from "@schornio/aibox-database/storage/createFile";
import { remove } from "@schornio/aibox-database/storage/remove";
import { inspect } from "@schornio/aibox-database/storage/inspect";
import { z } from "zod";
import type { platformRegistry, PlatformContext } from "./registry.ts";
import { getDocumentRepositoryById } from "@schornio/aibox-database/documentRepositories/getDocumentRepositoryById";
import { searchDocuments } from "@schornio/aibox-database/documentRepositories/searchDocuments";
import { requireStorageAccess } from "@schornio/aibox-database/storage/requireStorageAccess";
import { StorageSession } from "@schornio/aibox-database/storage/_utils/StorageSession";
import { list } from "@schornio/aibox-database/storage/list";
import { getDocumentContent } from "@schornio/aibox-database/storage/getDocumentContent";
import { validateStoragePath } from "@schornio/aibox-database/storage/validatePath";
import { writeStorageFileText } from "../documents/storage/writeStorageFileText.ts";

const comparisonPageSize = 10_000;

// Count Unicode code points so one offset works for both texts without
// cutting a surrogate pair on either side of the comparison.
function comparisonPage(text: string, offset: number) {
  let page = "";
  let index = 0;
  for (const point of text) {
    if (index === offset + comparisonPageSize) return { page, more: true };
    if (index >= offset) page += point;
    index++;
  }
  return { page, more: false };
}

export function addStorageTools(
  context: PlatformContext,
  registry: ReturnType<typeof platformRegistry>,
) {
  const { workspace } = registry;
  const add: typeof registry.add = (
    name,
    description,
    level,
    readOnly,
    schema,
    run,
  ) => {
    registry.add(name, description, level, readOnly, schema, run);
    if (level !== "editor") return;
    registry.add(
      name.replace("platform_", "platform_activity_"),
      description +
        " This user-level variant only accepts chat/transcription activity storage, never a repository.",
      "user",
      readOnly,
      schema,
      async (input) => {
        const value = input as {
          storage?: Storage;
          repositoryId?: string;
          from?: { storage?: Storage; repositoryId?: string };
          to?: { storage?: Storage; repositoryId?: string };
        };
        for (const target of value.from && value.to
          ? [value.from, value.to]
          : [value]) {
          if (
            target.repositoryId ||
            !target.storage ||
            target.storage.type === "documentRepository"
          )
            throw new Error("ACTIVITY_STORAGE_REQUIRED");
        }
        return run(input);
      },
    );
  };
  const { supabase } = context;
  const history = {
    supabase,
    createServiceClient: () => context.supabaseServiceRole,
    userId: context.userId,
    agentId: context.agentId,
  };
  const authenticatedUser = {
    userId: context.userId,
    userClaims: context.claims,
  };
  const location = {
    repositoryId: z.string().min(1).optional(),
    storage: z.optional(storageSchema),
  };
  const file = z.object({ ...location, path: z.string() });
  async function storageFor(
    input: { repositoryId?: string; storage?: Storage },
    write: boolean,
  ) {
    if (input.repositoryId && input.storage)
      throw new Error("AMBIGUOUS_STORAGE");
    if (input.storage && input.storage.type !== "documentRepository") {
      const storage = input.storage;
      const owner =
        storage.type === "activity"
          ? await getAgentById(storage.agentId, { supabase })
          : await getTranscriberById(storage.transcriberId, { supabase });
      workspace("user", owner.workspaceId);
      await requireStorageAccess(storage, write ? "write" : "read", {
        supabase,
        authenticatedClaims: context.claims,
      });
      return storage;
    }
    const repositoryId =
      input.repositoryId ??
      (input.storage?.type === "documentRepository"
        ? input.storage.documentRepositoryId
        : undefined);
    if (!repositoryId) throw new Error("STORAGE_REQUIRED");
    const repository = await getDocumentRepositoryById(repositoryId, {
      supabase,
    });
    workspace(write ? "editor" : "user", repository.workspaceId);
    const storage = {
      type: "documentRepository" as const,
      documentRepositoryId: repository.id,
      workspaceId: repository.workspaceId,
    };
    await requireStorageAccess(storage, write ? "write" : "read", {
      supabase,
      authenticatedClaims: context.claims,
    });
    return storage;
  }
  registry.add(
    "platform_file_history",
    "List the current and last 20 saved versions by path. Omit path for the repository trash (30 days).",
    "editor",
    true,
    z.object({ repositoryId: z.string().min(1), path: z.string().optional() }),
    async ({ repositoryId, path }) =>
      listStorageHistory(await storageFor({ repositoryId }, true), {
        ...history,
        path,
        authenticatedClaims: context.claims,
      }),
  );
  registry.add(
    "platform_file_compare",
    "Compare two versions of one repository file by id from platform_file_history. If either version is current, every page requires its exact createdAtISO as currentCreatedAtISO. Omit it for two archived versions. Returns before and after as source text, extracted Markdown or transcript (1 MiB maximum per version). Follow nextOffset as offset with the same arguments and concatenate each side separately (10,000 Unicode characters per side per call). A stale, unavailable or tooLarge result contains no text. On stale, discard prior pages and restart from platform_file_history.",
    "editor",
    true,
    z.object({
      repositoryId: z.string().min(1),
      path: z.string().min(1),
      fromId: z.uuid(),
      toId: z.uuid(),
      currentCreatedAtISO: z.iso.datetime({ offset: true }).optional(),
      offset: z.int().nonnegative().optional(),
    }),
    async ({ repositoryId, path, offset = 0, ...selection }) => {
      const storage = await storageFor({ repositoryId }, true);
      const comparison = await compareStorageVersions(storage, {
        ...selection,
        path: validateStoragePath(path),
        supabase,
        createServiceClient: history.createServiceClient,
        authenticatedClaims: context.claims,
      });
      if (!("before" in comparison)) return { kind: comparison.kind };
      const before = comparisonPage(comparison.before, offset);
      const after = comparisonPage(comparison.after, offset);
      return {
        kind: comparison.kind,
        before: before.page,
        after: after.page,
        nextOffset:
          before.more || after.more ? offset + comparisonPageSize : undefined,
      };
    },
  );
  registry.add(
    "platform_file_restore",
    `Restore an archived file version as a new version, or return a trashed file to its original path. Never overwrites an occupied trash destination. ${documentLinkHint}`,
    "editor",
    false,
    z.object({
      repositoryId: z.string().min(1),
      path: z.string().min(1),
      id: z.uuid(),
    }),
    async ({ repositoryId, path, id }) => {
      const storage = await storageFor({ repositoryId }, true);
      const result = await restoreStorageHistory(storage, {
        ...history,
        path,
        id,
        authenticatedUser,
        serverToken: context.serverToken,
        websocketProvider: context.websocketProvider,
      });
      return result.conflict
        ? result
        : { ...result, ...documentLink(storage, result.path) };
    },
  );
  add(
    "platform_files_list",
    `List files and folders in authorized repository or activity storage. Use an empty path for its root. ${documentLinkHint}`,
    "user",
    true,
    file,
    async ({ repositoryId, storage: suppliedStorage, path }) => {
      const storage = await storageFor(
        { repositoryId, storage: suppliedStorage },
        false,
      );
      if (path) validateStoragePath(path);
      const items = await list(
        path,
        new StorageSession({ storage, supabaseStorage: supabase.storage }),
      );
      return items.map((item) => ({
        ...item,
        ...documentLink(storage, item.path),
      }));
    },
  );
  add(
    "platform_file_read",
    `Read text or code, read-only Markdown extracted from HTML, CSV, SVG, images and documents, or transcript segments from authorized repository or activity storage. Use platform_file_download for the original. ${documentLinkHint}`,
    "user",
    true,
    file,
    async ({ repositoryId, storage: suppliedStorage, path }) => {
      const storage = await storageFor(
        { repositoryId, storage: suppliedStorage },
        false,
      );
      const filePath = validateStoragePath(path);
      const content = await getDocumentContent(
        filePath,
        new StorageSession({ storage, supabaseStorage: supabase.storage }),
      );
      return content
        ? { ...content, ...documentLink(storage, filePath) }
        : { status: "content_unavailable" };
    },
  );
  add(
    "platform_documents_search",
    "Search indexed repository documents by keywords and optional semantic query using the configured indexes. Use each match's appUrl unchanged for links.",
    "user",
    true,
    z.object({
      repositoryId: z.string().min(1),
      keywords: z.array(z.string().min(1)).max(30).default([]),
      semantic: z.string().max(10000).optional(),
      limit: z.number().int().min(1).max(100).default(20),
      skip: z.number().int().min(0).default(0),
    }),
    async ({ repositoryId, keywords, semantic, limit, skip }) => {
      const storage = await storageFor({ repositoryId }, false);
      const repository = await getDocumentRepositoryById(repositoryId, {
        supabase,
      });
      const results = await searchDocuments(
        repository,
        { keywords, semantic },
        {
          supabase,
          limit,
          skip,
          embeddingModel: (modelId) =>
            aiboxModelEmbedding(modelId, {
              supabaseServiceRole: context.supabaseServiceRole,
              serverToken: context.serverToken,
              websocketProvider: context.websocketProvider,
            }),
        },
      );
      const withLink = (match: DocumentRepositorySearchResult) => ({
        ...match,
        ...documentLink(storage, match.file.path),
      });
      return {
        documentsByKeywords: results.documentsByKeywords.map(withLink),
        documentsBySemantic: results.documentsBySemantic.map(withLink),
      };
    },
  );
  add(
    "platform_file_write",
    `Create or update a text or code original in authorized storage (up to 1 MiB UTF-8). Text files may have unknown extensions or no extension. Existing files of these types must contain UTF-8 text up to 1 MiB. For updates pass the previous source as expectedText to detect conflicts. For HTML, SVG and CSV obtain source with platform_file_download. Extracted Markdown and transcripts are read-only here. Saves history and queues processing and indexing. ${documentLinkHint}`,
    "editor",
    false,
    file.extend({
      text: z.string().max(1024 * 1024),
      expectedText: z
        .string()
        .max(1024 * 1024)
        .optional(),
      createIfMissing: z.boolean().default(false),
    }),
    async ({ repositoryId, storage: suppliedStorage, ...input }) => {
      const storage = await storageFor(
        { repositoryId, storage: suppliedStorage },
        true,
      );
      const result = await writeStorageFileText(
        { ...input, storage },
        {
          ...history,
          authenticatedUser,
          serverToken: context.serverToken,
          websocketProvider: context.websocketProvider,
        },
      );
      return result.status === "saved"
        ? { ...result, ...documentLink(storage, result.file.path) }
        : result;
    },
  );
  add(
    "platform_file_transfer",
    "Copy, move or rename a file between permitted storage locations. Extension changes and overwriting existing targets are rejected. Use the returned appUrl unchanged for links to a repository destination.",
    "editor",
    false,
    z.object({
      from: file,
      to: z.object({
        ...location,
        folder: z.string(),
        name: z.string().optional(),
      }),
      move: z.boolean().default(false),
    }),
    async (input) => {
      const from = await storageFor(input.from, input.move);
      const to = await storageFor(input.to, true);
      const result = await transferStorageFile(
        {
          from: { storage: from, path: input.from.path },
          to: { storage: to, folder: input.to.folder, name: input.to.name },
          move: input.move,
        },
        {
          ...history,
          authenticatedUser,
          serverToken: context.serverToken,
          websocketProvider: context.websocketProvider,
        },
      );
      return { ...result, ...documentLink(to, result.file.path) };
    },
  );
  async function withSession<T>(
    location: { repositoryId?: string; storage?: Storage },
    run: (
      session: StorageRealtimeSession,
      queue: ServerRealtimeProvider,
    ) => Promise<T>,
  ) {
    const storage = await storageFor(location, true);
    const signal = AbortSignal.timeout(60_000);
    await using queue = new ServerRealtimeProvider({
      documentName: getTaskQueueDocumentName(),
      serverToken: context.serverToken,
      websocketProvider: context.websocketProvider,
      disposalAbortSignal: signal,
    });
    await queue.waitForSynced({ abortSignal: signal });
    await using session = new StorageRealtimeSession({
      history,
      storage,
      supabaseStorage: supabase.storage,
      serverToken: context.serverToken,
      websocketProvider: context.websocketProvider,
      abortSignal: signal,
    });
    return await run(session, queue);
  }
  function requireIdle(
    session: StorageRealtimeSession,
    queue: ServerRealtimeProvider,
    path: string,
  ) {
    if (findActiveFileTask(queue.document, session.storage, path))
      throw new Error("FILE_PROCESSING_IN_PROGRESS");
  }
  async function processFile(
    path: string,
    session: StorageRealtimeSession,
    queue: ServerRealtimeProvider,
  ) {
    requireIdle(session, queue, path);
    const target = await inspect(path, session);
    if (!target?.file) throw new Error("FILE_NOT_FOUND");
    const task = await createStorageProcessingTask(
      {
        path,
        storage: session.storage,
        agentId: context.agentId,
        userId: context.userId,
        userClaims: limitPlatformClaims(
          context.claims,
          context.level,
          context.claims === "admin" && context.level !== "admin"
            ? (await getWorkspaces({ supabase })).map((w) => w.id)
            : [],
        ),
      },
      { supabase },
    );
    if (!task) return { status: "unsupported" };
    addTask(queue.document, task);
    await queue.waitForSynced({ abortSignal: session.abortSignal });
    session.logAction({ state: "processing", target });
    return { status: "queued", taskId: task.id };
  }
  add(
    "platform_folder_create",
    `Create a folder in authorized storage. ${documentLinkHint}`,
    "editor",
    false,
    file,
    async ({ repositoryId, storage: suppliedStorage, path }) =>
      withSession(
        { repositoryId, storage: suppliedStorage },
        async (session) => {
          const folderPath = validateStoragePath(path);
          await createFolder(folderPath, session);
          return { path, ...documentLink(session.storage, folderPath) };
        },
      ),
  );
  add(
    "platform_file_delete",
    "Move repository files (including folder contents) to trash for 30 days and remove their indexes. Activity files are permanently removed. Processing files cannot be removed.",
    "editor",
    false,
    file,
    async ({ repositoryId, storage: suppliedStorage, path }) =>
      withSession(
        { repositoryId, storage: suppliedStorage },
        async (session, queue) => {
          await remove(validateStoragePath(path), session, {
            supabase,
            beforeRemove: (target) => requireIdle(session, queue, target),
          });
          return { path };
        },
      ),
  );
  add(
    "platform_file_process",
    `Queue extraction, indexing or transcription for a stored file using its configured transcriber. ${documentLinkHint}`,
    "editor",
    false,
    file,
    async ({ repositoryId, storage: suppliedStorage, path }) =>
      withSession(
        { repositoryId, storage: suppliedStorage },
        async (session, queue) => {
          const filePath = validateStoragePath(path);
          const result = await processFile(filePath, session, queue);
          return { ...result, ...documentLink(session.storage, filePath) };
        },
      ),
  );
  add(
    "platform_file_upload",
    `Upload a new base64-encoded file (up to 1 MiB) and queue extraction or transcription when supported. Existing files are never overwritten. ${documentLinkHint}`,
    "editor",
    false,
    file.extend({
      base64: z
        .string()
        .max(1_398_104)
        .regex(
          /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/,
        ),
      mimeType: z.string().max(200).default("application/octet-stream"),
    }),
    async ({
      repositoryId,
      storage: suppliedStorage,
      path,
      base64,
      mimeType,
    }) =>
      withSession(
        { repositoryId, storage: suppliedStorage },
        async (session, queue) => {
          path = validateStoragePath(path);
          requireIdle(session, queue, path);
          const bytes = Buffer.from(base64, "base64");
          if (bytes.length > 1024 * 1024) throw new Error("FILE_TOO_LARGE");
          await withStorageFileLock(
            session.storage,
            path,
            supabase,
            session.abortSignal,
            async () => {
              await createFile(
                new Blob([bytes], { type: mimeType }),
                path,
                session,
                { upsert: false },
              );
            },
          );
          return {
            path,
            processing: await processFile(path, session, queue),
            ...documentLink(session.storage, path),
          };
        },
      ),
  );
  add(
    "platform_file_download",
    "Get a short-lived download URL for an authorized original file, including audio or binary content. For repository files, use appUrl unchanged for links to the app and url only for downloading.",
    "user",
    true,
    file,
    async ({ repositoryId, storage: suppliedStorage, path }) => {
      const storage = await storageFor(
        { repositoryId, storage: suppliedStorage },
        false,
      );
      const session = new StorageSession({
        storage,
        supabaseStorage: supabase.storage,
      });
      const filePath = validateStoragePath(path);
      const { data, error } = await session.supabaseStorage.createSignedUrl(
        session.getStoragePath(filePath).storagePath,
        60,
        { download: true },
      );
      if (error || !data) throw new Error("DOWNLOAD_FAILED");
      return {
        expiresIn: 60,
        url: data.signedUrl,
        ...documentLink(storage, filePath),
      };
    },
  );
  add(
    "platform_transcription_segment_update",
    "Correct or review a transcript segment using the previously read segment for conflict detection. Holds the same file lease as the editor.",
    "editor",
    false,
    file.extend({
      segmentIndex: z.number().int().min(0),
      expectedSegment: transcriptionSegmentSchema,
      text: z.string().max(100000).nullable(),
      reviewed: z.boolean(),
    }),
    async ({ repositoryId, storage: suppliedStorage, ...input }) =>
      withSession(
        { repositoryId, storage: suppliedStorage },
        async (session, queue) => {
          input.path = validateStoragePath(input.path);
          return withStorageFileLock(
            session.storage,
            input.path,
            supabase,
            session.abortSignal,
            async () => {
              requireIdle(session, queue, input.path);
              return updateTranscriptionSegment(input, { session });
            },
          );
        },
      ),
  );

  add(
    "platform_file_upload_url",
    "Create a signed upload URL for a new file without the inline base64 size limit. Upload the bytes, then call platform_file_process (or its activity variant) to extract/index/transcribe.",
    "editor",
    false,
    file,
    async ({ repositoryId, storage: suppliedStorage, path }) => {
      const storage = await storageFor(
        { repositoryId, storage: suppliedStorage },
        true,
      );
      const session = new StorageSession({
        storage,
        supabaseStorage: supabase.storage,
      });
      const { data, error } =
        await session.supabaseStorage.createSignedUploadUrl(
          session.getStoragePath(validateStoragePath(path)).storagePath,
          { upsert: false },
        );
      if (error || !data) throw new Error("UPLOAD_URL_FAILED");
      return { storage, path, signedUrl: data.signedUrl, token: data.token };
    },
  );
}
