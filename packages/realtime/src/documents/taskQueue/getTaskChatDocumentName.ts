import type { Task } from "./_types.ts";
import { getChatDocumentName } from "../chat/_utils.ts";
import { getTranscribeDocumentName } from "../transcribe/_utils.ts";

/** The durable chat_document_name also identifies transcription activities.
 * The scheduler must match the same identity used to claim a task. */
export function getTaskChatDocumentName(task: Task) {
  if (task.chat) return getChatDocumentName(task.chat);
  if (task.type === "chat") return getChatDocumentName(task.parameters);
  if (task.type === "process-file" || task.type === "transcribe") {
    const { storage } = task.parameters;
    if (storage.type === "activity") return getChatDocumentName(storage);
    if (storage.type === "activity-transcription")
      return getTranscribeDocumentName(storage);
  }
  return undefined;
}
