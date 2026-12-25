import {
  appendStoragePath,
  documentAppPath,
} from "@schornio/aibox-package-utils/appPaths";
import type { Storage } from "@schornio/aibox-package-database/storage/_types";

export function storageToAppBasePath(storage?: Storage) {
  switch (storage?.type) {
    case "activity":
      return `/agent/${storage.agentId}/${storage.activityId}/files`;
    case "activity-transcription":
      return `/app/transcribe/${storage.transcriberId}/${storage.activityId}/files`;
    case "documentRepository":
      return documentAppPath(storage.documentRepositoryId);
  }

  return undefined;
}

export function storageAppPath(base: Storage | string, path: string) {
  const root = typeof base === "string" ? base : storageToAppBasePath(base);
  return appendStoragePath(root, path);
}
