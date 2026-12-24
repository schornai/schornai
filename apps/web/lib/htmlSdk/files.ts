import "server-only";
import {
  canStoreText,
  fileNeedsProcessing,
  isTextFile,
} from "@schornio/aibox-package-utils/getFileTypeLabel";
import { newTextSource } from "@schornio/aibox-package-database/storage/_utils/textSource";
import {
  queueFileProcessing,
  requireIdleFile,
  withStorageFileOperation,
} from "@/lib/storageFileOperations";
import { EMPTY_FOLDER_PLACEHOLDER } from "@schornio/aibox-package-database/storage/_utils/toStorageObjectArray";
import type { SdkResource } from "./manifest";
import { ServerRealtimeWebsocketProvider } from "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider";
import type { StorageRealtimeSession } from "@schornio/aibox-package-database/storage/_types";
import { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";
import type { SupabaseClient } from "@schornio/aibox-package-database/_shared/_types";
import { createFile } from "@schornio/aibox-package-database/storage/createFile";
import { createFolder } from "@schornio/aibox-package-database/storage/createFolder";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/createSupabaseServiceRoleClient";
import { getDocumentBlob } from "@schornio/aibox-package-database/storage/getDocumentBlob";
import { getDocumentContent } from "@schornio/aibox-package-database/storage/getDocumentContent";
import { getRealtimeServerToken } from "@schornio/aibox-realtime/server/getRealtimeServerToken";
import { inspect } from "@schornio/aibox-package-database/storage/inspect";
import { list } from "@schornio/aibox-package-database/storage/list";
import { remove } from "@schornio/aibox-package-database/storage/remove";
import { replaceRepositoryFile } from "@schornio/aibox-package-database/storage/replaceRepositoryFile";
import { requireStorageAccess } from "@schornio/aibox-package-database/storage/requireStorageAccess";
import { revalidatePath } from "next/cache";
import { sdkPath } from "./path";
import { transcriptionToText } from "@schornio/aibox-package-database/storage/transcriptionToText";
import { withStorageFileLock } from "@schornio/aibox-package-database/storage/withStorageFileLock";
import { writeStorageFileText } from "@schornio/aibox-realtime/documents/storage/writeStorageFileText";
import { z } from "zod";

const maxRead = 1024 * 1024;
const text = z.string().max(512 * 1024);
const binary = {
  base64: z.base64().max(480 * 1024),
  mimeType: z
    .string()
    .max(200)
    .regex(/^[\w.+-]+\/[\w.+-]+$/)
    .optional(),
};
const resource = z.string().min(1).max(128);
const target = { path: sdkPath.min(1), resource };

export const filesRequestSchema = z.union([
  z.strictObject({
    op: z.literal("files.list"),
    path: sdkPath,
    resource,
  }),
  z.strictObject({
    op: z.literal("files.read"),
    ...target,
    format: z.enum(["text", "base64"]).optional(),
  }),
  z.strictObject({ op: z.literal("files.create"), ...target, text }),
  z.strictObject({ op: z.literal("files.create"), ...target, ...binary }),
  z.strictObject({
    op: z.literal("files.update"),
    ...target,
    expectedText: text,
    text,
  }),
  z.strictObject({
    op: z.literal("files.update"),
    ...target,
    ...binary,
    expectedUpdatedAtISO: z.iso.datetime(),
  }),
  z.strictObject({ op: z.literal("files.delete"), ...target }),
  z.strictObject({ op: z.literal("files.mkdir"), ...target }),
  z.strictObject({ op: z.literal("files.transcribe"), ...target }),
  z.strictObject({ op: z.literal("files.transcript"), ...target }),
]);
type Request = z.infer<typeof filesRequestSchema>;
type Folder = Omit<Extract<SdkResource, { type: "folder" }>, "access">;

async function readFile(
  request: Extract<Request, { op: "files.read" | "files.transcript" }>,
  path: string,
  session: StorageSession,
) {
  const file = await inspect(path, session);
  if (!file?.file) throw new Error("FILE_NOT_FOUND");
  if (request.op === "files.transcript") {
    if (fileNeedsProcessing(path) !== "transcript")
      throw new Error("MEDIA_REQUIRED");
    const content = await getDocumentContent(path, session);
    return content?.type === "transcript"
      ? { segments: content.segments, text: transcriptionToText(content) }
      : null;
  }
  if (file.size > maxRead) throw new Error("FILE_TOO_LARGE");
  const blob = await getDocumentBlob(path, session);
  if (!blob || blob.size > maxRead) throw new Error("FILE_UNAVAILABLE");
  return request.format === "base64"
    ? Buffer.from(await blob.arrayBuffer()).toString("base64")
    : new TextDecoder("utf-8", { fatal: true }).decode(
        await blob.arrayBuffer(),
      );
}

// Caller holds the destination's file lease. Text edits go through the editor
// separately so a binary replacement can never bypass expectedText.
async function saveUpload(
  request: Extract<
    Request,
    | { op: "files.create" | "files.mkdir" }
    | { op: "files.update"; base64: string }
  >,
  path: string,
  session: StorageRealtimeSession,
) {
  if (request.op !== "files.update") {
    const parent = path.split("/").slice(0, -1).join("/");
    if (!(await inspect(parent, session))?.folder)
      throw new Error("TARGET_FOLDER_NOT_FOUND");
    if (await inspect(path, session)) throw new Error("FILE_ALREADY_EXISTS");
    if (request.op === "files.mkdir") return createFolder(path, session);
  } else if (
    isTextFile(path) ||
    (canStoreText(path) && (await getDocumentContent(path, session)))
  ) {
    throw new Error("EXPECTED_TEXT_REQUIRED");
  }

  const file =
    "text" in request
      ? newTextSource(path, request.text)
      : new Blob([Buffer.from(request.base64, "base64")], {
          type: request.mimeType ?? "application/octet-stream",
        });
  if (request.op === "files.create")
    return createFile(file, path, session, { upsert: false });
  return replaceRepositoryFile(
    { expectedUpdatedAtISO: request.expectedUpdatedAtISO, file, path },
    { session },
  );
}

export async function executeFiles(
  request: Request,
  resource: Folder,
  supabase: SupabaseClient,
) {
  const path = sdkPath.parse(
    [resource.path, request.path].filter(Boolean).join("/"),
  );
  const storage = {
    documentRepositoryId: resource.documentRepositoryId,
    type: "documentRepository" as const,
    workspaceId: resource.workspaceId,
  };
  if (
    request.op === "files.list" ||
    request.op === "files.read" ||
    request.op === "files.transcript"
  ) {
    await requireStorageAccess(storage, "read", { supabase });
    const session = new StorageSession({
      abortSignal: AbortSignal.timeout(30000),
      storage,
      supabaseStorage: supabase.storage,
    });
    if (request.op !== "files.list") return readFile(request, path, session);
    return (await list(path, session)).map((item) => ({
      ...item,
      path: [request.path, item.name].filter(Boolean).join("/"),
    }));
  }

  if (
    path
      .split("/")
      .some((part) => part.toLowerCase() === "schornai-manifest.json")
  )
    throw new Error("MANIFEST_READ_ONLY");

  // Both mutation helpers authorize the repository for writing before opening
  // a privileged realtime connection or accessing the file history.
  if (request.op === "files.transcribe") {
    if (fileNeedsProcessing(path) !== "transcript")
      throw new Error("MEDIA_REQUIRED");
    return withStorageFileOperation(
      storage,
      path,
      supabase,
      async ({ session, queue }) => {
        const file = await inspect(path, session);
        if (!file?.file) throw new Error("FILE_NOT_FOUND");
        return {
          status: await queueFileProcessing(file, { queue, session, supabase }),
        };
      },
    );
  }
  const savedFile: { path: string; indexQueued?: false } = {
    path: request.path,
  };
  if (request.op === "files.update" && "text" in request) {
    const result = await writeStorageFileText(
      { expectedText: request.expectedText, path, storage, text: request.text },
      {
        createServiceClient: createSupabaseServiceRoleClient,
        serverToken: getRealtimeServerToken(),
        supabase,
        websocketProvider: new ServerRealtimeWebsocketProvider(),
      },
    );
    if (result.status !== "saved") throw new Error("FILE_NOT_SAVED");
    if (!result.indexQueued) savedFile.indexQueued = false;
  } else {
    await withStorageFileOperation(
      storage,
      path,
      supabase,
      async ({ session, queue }) => {
        if (request.op === "files.delete") {
          const item = await inspect(path, session);
          if (!item) throw new Error("FILE_NOT_FOUND");
          if (item.folder && (await list(path, session)).length)
            throw new Error("FOLDER_NOT_EMPTY");
          // Even if contents change during deletion, never remove descendants.
          const allowed = item.folder
            ? path + "/" + EMPTY_FOLDER_PLACEHOLDER
            : path;
          await remove(path, session, {
            beforeRemove(file) {
              if (file !== allowed) throw new Error("FILE_CHANGED");
              requireIdleFile(queue, storage, file);
            },
            supabase,
          });
          return;
        }

        const saved = await withStorageFileLock(
          storage,
          path,
          supabase,
          session.abortSignal,
          () => {
            requireIdleFile(queue, storage, path);
            return saveUpload(request, path, session);
          },
        );
        // Queue only after releasing the lease. Audio/video requires its own
        // explicit transcribe request, including a separate approval in ask mode.
        if (saved && fileNeedsProcessing(path) !== "transcript") {
          try {
            await queueFileProcessing(saved, { queue, session, supabase });
          } catch {
            // As in the text editor, a queue failure cannot undo the save.
            savedFile.indexQueued = false;
          }
        }
      },
    );
  }
  revalidatePath(
    "/app/documents/[documentRepositoryId]/files/[[...path]]",
    "page",
  );
  return savedFile;
}
