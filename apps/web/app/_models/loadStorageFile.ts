import {
  canStoreText,
  fileNeedsProcessing,
  isTextFile,
} from "@schornio/aibox-package-utils/getFileTypeLabel";
import type { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";
import { getDocumentBlob } from "@schornio/aibox-package-database/storage/getDocumentBlob";
import { getDocumentContent } from "@schornio/aibox-package-database/storage/getDocumentContent";

// When extraction is required, the model's text can never be used as the
// editor's original, even if it is the only content currently available.
export async function loadStorageFile(path: string, session: StorageSession) {
  const text = isTextFile(path);
  const extract = fileNeedsProcessing(path);
  const [fileContent, original] = await Promise.all([
    getDocumentContent(path, session),
    text && extract ? getDocumentBlob(path, session) : undefined,
  ]);
  if (!text && (!canStoreText(path) || !fileContent)) return { fileContent };
  const source = extract
    ? await original?.text()
    : fileContent?.type === "markdown"
      ? fileContent.current
      : undefined;
  if (source === undefined) throw new Error("FILE_NOT_FOUND");
  return { fileContent, source };
}
