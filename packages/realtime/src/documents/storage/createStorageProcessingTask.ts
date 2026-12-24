import type { Storage } from "@schornio/aibox-database/storage/_types";
import type { UserClaims } from "@schornio/aibox-database/auth/_types";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { getStorageTranscriber } from "@schornio/aibox-database/storage/getStorageTranscriber";
import { getDocumentContent } from "@schornio/aibox-database/storage/getDocumentContent";
import { StorageSession } from "@schornio/aibox-database/storage/_utils/StorageSession";
import {
  canStoreText,
  fileNeedsProcessing,
  isTextFile,
} from "@schornio/aibox-package-utils/getFileTypeLabel";
import type { Task } from "../taskQueue/_types.ts";

// One routing decision for normal uploads and downloaded files.
export async function createStorageProcessingTask(
  parameters: {
    agentId?: string;
    useSavedContent?: boolean;
    path: string;
    storage: Storage;
    userId: string;
    userClaims: UserClaims;
  },
  {
    supabase,
    requireTranscription,
  }: { supabase: SupabaseClient; requireTranscription?: boolean },
): Promise<
  | Extract<Task, { state: "pending"; type: "process-file" | "transcribe" }>
  | undefined
> {
  const base = {
    id: crypto.randomUUID(),
    requiredCapabilities: [],
    state: "pending" as const,
  };
  if (parameters.useSavedContent)
    return { ...base, type: "process-file", parameters };
  const processing = fileNeedsProcessing(parameters.path);
  if (processing === "transcript") {
    const transcriber = await getStorageTranscriber(parameters.storage, {
      supabase,
      required: requireTranscription,
    });
    if (!transcriber?.modelIdentifier) return undefined;
    return {
      ...base,
      type: "transcribe",
      requiredCapabilities: [
        transcriber.modelIdentifier.startsWith("external:")
          ? "external-transcription"
          : `transcriber:${transcriber.modelIdentifier}`,
      ],
      parameters: {
        ...parameters,
        modelIdentifier: transcriber.modelIdentifier,
        modelPrompt: transcriber.prompt,
        retryLevel: transcriber.retryLevel,
      },
    };
  }
  if (processing === "text" || isTextFile(parameters.path))
    return { ...base, type: "process-file", parameters };
  // Avoid queuing binary uploads as failed text jobs. The worker verifies
  // the original again under its lease before indexing it.
  if (canStoreText(parameters.path)) {
    const session = new StorageSession({
      storage: parameters.storage,
      supabaseStorage: supabase.storage,
    });
    if (await getDocumentContent(parameters.path, session))
      return {
        ...base,
        type: "process-file",
        parameters: { ...parameters, useSavedContent: true },
      };
  }
  return undefined;
}
