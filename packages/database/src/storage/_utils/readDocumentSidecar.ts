import { transcriptionSchema } from "../_schemas.ts";
import { trySync } from "@schornio/aibox-package-utils/trySync";

// Older objects appended generated history after this exact marker. New
// text/markdown objects must preserve even literal changelog examples verbatim.
async function readMarkdown(blob: Blob) {
  const text = await blob.text();
  if (/^text\/markdown(?:;|$)/i.test(blob.type)) return text;
  const marker = "\n# CHANGELOG\n\n";
  const offset = text.lastIndexOf(marker);
  if (offset === -1) return text;
  const history = text.slice(offset + marker.length);
  return history === "" ||
    /^## Version \d+\n\n\d{4}-\d{2}-\d{2}T[\d:.]+Z\n\n\| action \| row \| change /.test(
      history,
    )
    ? text.slice(0, offset)
    : text;
}

export async function readDocumentSidecar(
  blob: Blob,
  type: "text" | "transcript",
) {
  if (type === "text")
    return { type: "markdown" as const, current: await readMarkdown(blob) };
  const transcriptString = await blob.text();
  const transcript = transcriptionSchema.safeParse(
    trySync(() => JSON.parse(transcriptString)).data,
  ).data;
  return transcript
    ? { ...transcript, type: "transcript" as const }
    : undefined;
}
