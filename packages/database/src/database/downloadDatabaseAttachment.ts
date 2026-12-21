import {
  type AttachmentTarget,
  bucket,
  requireLiveAttachment,
} from "./_attachments.ts";
import type { DatabaseOptions } from "./_types.ts";

export async function downloadDatabaseAttachment(
  input: AttachmentTarget,
  options: DatabaseOptions,
) {
  await requireLiveAttachment(input, options);
  const { data, error } = await options.supabaseServiceRole.storage
    .from(bucket)
    .download(input.path);
  if (error || !data) throw new Error("DATABASE_ATTACHMENT_DOWNLOAD_FAILED");
  return data;
}
