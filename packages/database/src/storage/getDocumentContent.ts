import {
  MARKDOWN_FILE_EXTENSION,
  TRANSCRIPT_FILE_EXTENSION,
} from "./_utils/toStorageObjectArray.ts";
import {
  fileNeedsProcessing,
  isTextFile,
} from "@schornio/aibox-package-utils/getFileTypeLabel";
import { getDocumentBlob } from "./getDocumentBlob.ts";
import { readDocumentSidecar } from "./_utils/readDocumentSidecar.ts";

export async function getDocumentContent(
  ...[path, ...params]: Parameters<typeof getDocumentBlob>
) {
  const fileContentLocation = fileNeedsProcessing(path);

  if (fileContentLocation) {
    const suffix =
      fileContentLocation === "text"
        ? MARKDOWN_FILE_EXTENSION
        : TRANSCRIPT_FILE_EXTENSION;
    const blob = await getDocumentBlob(path + suffix, ...params);
    // Missing extracts must never silently expose the source of HTML, SVG or CSV.
    return blob ? readDocumentSidecar(blob, fileContentLocation) : undefined;
  }

  // Direct text is already model-readable. Its original takes precedence over
  // any stale sidecar, including those from older versions of the app.
  if (isTextFile(path)) {
    const source = await getDocumentBlob(path, ...params);
    if (source)
      return { type: "markdown" as const, current: await source.text() };
  }
  return undefined;
}
