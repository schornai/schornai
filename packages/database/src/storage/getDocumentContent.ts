import {
  MARKDOWN_FILE_EXTENSION,
  TRANSCRIPT_FILE_EXTENSION,
} from "./_utils/toStorageObjectArray.ts";
import {
  canStoreText,
  fileNeedsProcessing,
  isTextFile,
} from "@schornio/aibox-package-utils/getFileTypeLabel";
import { getDocumentBlob } from "./getDocumentBlob.ts";
import { readDocumentSidecar } from "./_utils/readDocumentSidecar.ts";
import { decodeTextSource, MAX_TEXT_BYTES } from "./_utils/textSource.ts";
import type { StorageSession } from "./_utils/StorageSession.ts";

export async function getDocumentContent(
  path: string,
  session: StorageSession,
) {
  const fileContentLocation = fileNeedsProcessing(path);

  if (fileContentLocation) {
    const suffix =
      fileContentLocation === "text"
        ? MARKDOWN_FILE_EXTENSION
        : TRANSCRIPT_FILE_EXTENSION;
    const blob = await getDocumentBlob(path + suffix, session);
    // Missing extracts must never silently expose the source of HTML, SVG or CSV.
    return blob ? readDocumentSidecar(blob, fileContentLocation) : undefined;
  }

  // Direct text is already model-readable. Its original takes precedence over
  // any stale sidecar, including those from older versions of the app.
  if (!canStoreText(path)) return undefined;
  const known = isTextFile(path);
  const source = await getDocumentBlob(
    path,
    session,
    known ? undefined : MAX_TEXT_BYTES,
  );
  if (!source) return undefined;
  const current = known ? await source.text() : await decodeTextSource(source);
  return current === undefined
    ? undefined
    : { type: "markdown" as const, current };
}
