import type { StorageSession } from "@schornio/aibox-package-database/storage/_utils/StorageSession";
import { getOriginalFileSource } from "@schornio/aibox-package-database/storage/getOriginalFileSource";
import {
  storageDownloadResponse,
  storageFileResponse,
} from "./storageDownloadResponse";

/** Only after checking read access and resolving a visible file. Default to
 * download isolation even if the request was made by the preview handler. */
export async function storageOriginalResponse(
  request: Request,
  path: string,
  session: StorageSession,
) {
  const source = await getOriginalFileSource(path, session);
  if (!source) return new Response(null, { status: 404 });
  return source.blob
    ? storageFileResponse(new Response(source.blob))
    : storageDownloadResponse(request, source.signedUrl);
}
