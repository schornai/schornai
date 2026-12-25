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
  const file = await requireLiveAttachment(input, options);
  const { data, error } = await options.supabaseServiceRole.storage
    .from(bucket)
    .download(file.path);
  if (error || !data || data.size !== file.size)
    throw new Error("DATABASE_ATTACHMENT_DOWNLOAD_FAILED");
  return data;
}
