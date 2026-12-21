import {
  type AttachmentTarget,
  bucket,
  requireLiveAttachment,
} from "./_attachments.ts";
import type { DatabaseOptions } from "./_types.ts";
import { attachmentSchema } from "./_schema.ts";

const chunkSize = 48 * 1024;
const unavailable = "DATABASE_ATTACHMENT_DOWNLOAD_FAILED";

/** Server-only. Authorize the live reference before reading immutable metadata.
 * The short-lived Storage URL must never reach callers or error messages. */
export async function downloadDatabaseAttachmentChunk(
  input: AttachmentTarget & { offset?: number },
  options: DatabaseOptions,
) {
  const { path, offset = 0 } = input;
  const rowId = await requireLiveAttachment(input, options);
  const { data, error } = await options.supabaseServiceRole
    .from("database_attachments")
    .select("metadata")
    .eq("path", path)
    .eq("row_id", rowId)
    .maybeSingle();
  const attachment = attachmentSchema.safeParse(data?.metadata);
  if (error || !attachment.success || attachment.data.path !== path)
    throw new Error(unavailable);
  const { size, type } = attachment.data;
  if (!Number.isSafeInteger(offset) || offset < 0 || offset >= size)
    throw new Error("DATABASE_ATTACHMENT_INVALID");
  const end = Math.min(size, offset + chunkSize);
  const range = `${offset}-${end - 1}`;
  try {
    const signed = await options.supabaseServiceRole.storage
      .from(bucket)
      .createSignedUrl(path, 60);
    if (signed.error || !signed.data) throw new Error(unavailable);
    const response = await fetch(signed.data.signedUrl, {
      cache: "no-store",
      headers: { Range: `bytes=${range}` },
      redirect: "error",
    });
    if (
      !response.body ||
      response.status !== 206 ||
      response.headers.get("content-range") !== `bytes ${range}/${size}`
    ) {
      await response.body?.cancel();
      throw new Error(unavailable);
    }
    // Bound the read even if Storage sends an incorrect or missing length.
    const bytes = new Uint8Array(end - offset);
    let received = 0;
    for await (const part of response.body) {
      bytes.set(part, received);
      received += part.byteLength;
    }
    if (received !== bytes.length) throw new Error(unavailable);
    return {
      bytes,
      mimeType: type,
      nextOffset: end < size ? end : undefined,
      size,
    };
  } catch {
    throw new Error(unavailable);
  }
}
