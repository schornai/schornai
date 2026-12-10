import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import type { StorageTranscription } from "@schornio/aibox-package-database/storage/_types";
import { externalMediaModel } from "./externalMediaModel.ts";

export async function transcribeExternalAudio(
  identifier: string,
  prepared: { audio: Uint8Array; mediaType: string; duration: number },
  prompt: string | undefined,
  {
    abortSignal,
    supabaseServiceRole,
  }: { abortSignal: AbortSignal; supabaseServiceRole: SupabaseClient },
): Promise<StorageTranscription> {
  const connection = await externalMediaModel(
    identifier,
    supabaseServiceRole,
    abortSignal,
  );
  if (connection.type !== "external_transcription_v1")
    throw new Error("INVALID_TRANSCRIPTION_MODEL");
  try {
    const { text, segments, durationInSeconds } =
      await connection.model.doGenerate({
        audio: prepared.audio,
        mediaType: prepared.mediaType,
        abortSignal,
        providerOptions: {
          openai: prompt ? { prompt } : {},
          // A deployment name must not switch away from the configured Azure OpenAI endpoint.
          azure: { api: "openai" },
          mistral: {
            timestampGranularities: ["segment"],
            ...(prompt && { contextBias: [prompt] }),
          },
          google: {
            wordTimestamp: true,
            ...(prompt && { customVocabulary: [prompt] }),
          },
        },
      });
    const timedSegments = segments.length
      ? segments
      : text.trim()
        ? [
            {
              text,
              startSecond: 0,
              endSecond: durationInSeconds ?? prepared.duration,
            },
          ]
        : [];
    return {
      segments: timedSegments.map(({ text, startSecond, endSecond }) => ({
        timeStart: startSecond,
        timeEnd: endSecond,
        reviewed: false,
        words: [{ word: text, timeStart: startSecond, timeEnd: endSecond }],
      })),
    };
  } catch {
    abortSignal.throwIfAborted();
    throw new Error("EXTERNAL_TRANSCRIPTION_FAILED");
  }
}
