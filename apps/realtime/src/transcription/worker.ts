import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { runTranscriptionWorker } from "@schornio/aibox-realtime/server/runTranscriptionWorker";
import { transcribeExternalAudio } from "@schornio/aibox-realtime/models/transcribeExternalAudio";
import { prepareAudio } from "./prepareAudio.ts";

export function externalTranscriptionWorker(options: {
  token: string;
  workerIdentifier: string;
  abortSignal?: AbortSignal;
  supabaseServiceRole: SupabaseClient;
}) {
  return runTranscriptionWorker({
    ...options,
    capabilities: ["external-transcription"],
    modelType: "external_transcription_v1",
    async transcribe(request) {
      const prepared = await prepareAudio(request);
      if (!prepared) return { segments: [] };
      return transcribeExternalAudio(
        request.modelIdentifier,
        prepared,
        request.modelPrompt,
        {
          abortSignal: request.abortSignal,
          supabaseServiceRole: options.supabaseServiceRole,
        },
      );
    },
  });
}
