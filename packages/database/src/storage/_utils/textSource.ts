import {
  canStoreText,
  isTextFile,
  textSourceMimeType,
} from "@schornio/aibox-package-utils/getFileTypeLabel";

export const MAX_TEXT_BYTES = 1024 * 1024;

// Octet-stream is also the default for uploads with no reported MIME type.
// Only reject explicit binary formats here. The original bytes decide otherwise.
export function hasBinaryMimeType(type: string) {
  return /^(?:audio\/|video\/|image\/(?!svg\+xml)|font\/|application\/(?:pdf|zip|gzip|x-7z-compressed|x-rar-compressed|x-tar|x-msdownload|msword|vnd\.openxmlformats-officedocument\.))/i.test(
    type,
  );
}

function isPlainText(text: string) {
  // Allow line breaks, tabs and form feeds but reject binary control bytes.
  return text.isWellFormed() && !/[\x00-\x08\x0b\x0e-\x1f\x7f]/.test(text);
}

export function validateTextContent(path: string, text: string) {
  const size = new TextEncoder().encode(text).byteLength;
  if (size > MAX_TEXT_BYTES) throw new Error("TEXT_FILE_TOO_LARGE");
  if (!isTextFile(path) && !isPlainText(text))
    throw new Error("INVALID_TEXT_CONTENT");
  return size;
}

export function newTextSource(path: string, text: string) {
  if (!canStoreText(path)) throw new Error("UNSUPPORTED_NEW_TEXT_FILE");
  validateTextContent(path, text);
  return new Blob([text], { type: textSourceMimeType(path) });
}

/** Never convert malformed bytes to replacement characters before an edit. */
export async function decodeTextSource(blob: Blob) {
  if (blob.size > MAX_TEXT_BYTES || hasBinaryMimeType(blob.type))
    return undefined;
  const bytes = await blob.arrayBuffer();
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return isPlainText(text) ? text : undefined;
  } catch {
    return undefined;
  }
}
