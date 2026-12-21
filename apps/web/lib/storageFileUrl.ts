import type { Storage } from "@schornio/aibox-package-database/storage/_types";
import { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";

export function storageFileUrl(storage: Storage, path: string): string {
  const bucket = StorageSession.getStorageName(storage.type);
  const { storagePath } = StorageSession.getStoragePath(path, storage);
  return `/api/storage/${bucket}/${storagePath.split("/").map(encodeURIComponent).join("/")}`;
}
