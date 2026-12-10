import { createSupabaseClient } from "@schornio/aibox-database/_util/createSupabaseClient";
import { runTranscriptionWorker } from "@schornio/aibox-realtime/server/runTranscriptionWorker";
import { prepareTranscriberEnvironment } from "@schornio/aibox-package-utils/prepareTranscriberEnvironment";
import { TranscriberProcess } from "./runTranscriber.ts";
import { getInstalledModels } from "./getInstalledModels.ts";

export async function transcribeWorker(options: {
  token: string;
  workerIdentifier: string;
  abortSignal?: AbortSignal;
}) {
  Object.assign(process.env, prepareTranscriberEnvironment(process.env));
  await using transcriber = new TranscriberProcess();
  await runTranscriptionWorker({
    ...options,
    supabaseServiceRole: createSupabaseClient({
      environmentKeys: { supabaseKey: "SUPABASE_SERVICE_ROLE_KEY" },
    }),
    capabilities: getInstalledModels,
    modelType: "mlx_whisper_v1",
    transcribe: (request) => transcriber.transcribe(request),
  });
}
