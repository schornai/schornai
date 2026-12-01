import type { ToolWebFetch } from "./_types.ts";

const previewLength = 10_000;

/** The complete extraction lives at the returned file path. */
export function limitWebFetchResult(
  output: ToolWebFetch["output"],
): ToolWebFetch["output"] {
  if (
    !output.ok ||
    !("file" in output) ||
    !output.content ||
    output.content.length <= previewLength
  )
    return output;
  // Offsets use UTF-16, as in storage-read-file. Keep a surrogate pair
  // together when the preview ends in the middle of a character.
  const content = output.content
    .slice(0, previewLength)
    .replace(/[\uD800-\uDBFF]$/u, "");
  return {
    ...output,
    content,
    totalLength: output.content.length,
    nextOffset: content.length,
  };
}
