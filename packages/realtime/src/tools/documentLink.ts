import type { Storage } from "@schornio/aibox-database/storage/_types";
import { documentAppPath } from "@schornio/aibox-package-utils/appPaths";

export const documentLinkHint =
  "Use the returned root-relative appUrl unchanged for links to repositories, folders and files.";

/** Link the actual repository path, which can differ from an agent's mount path. */
export function documentLink(storage: Storage, path: string) {
  return storage.type === "documentRepository"
    ? { appUrl: documentAppPath(storage.documentRepositoryId, path) }
    : {};
}
