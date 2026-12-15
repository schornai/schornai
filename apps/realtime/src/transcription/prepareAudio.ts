import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { maxVoiceSeconds } from "@schornio/aibox-database/chat/voiceMessage";
import type { TranscriptionRequest } from "@schornio/aibox-realtime/server/runTranscriptionWorker";

const run = promisify(execFile);

// Decode only the first audio track, even for video containers. Voice limits use
// decoded audio duration because browser recordings can omit container duration.
export async function prepareAudio({
  file,
  voiceMode,
  abortSignal,
}: TranscriptionRequest) {
  abortSignal.throwIfAborted();
  const directory = await mkdtemp(join(tmpdir(), "schornai-transcription-"));
  try {
    const input = join(directory, "source");
    const output = join(directory, voiceMode ? "voice.wav" : "audio.mp3");
    await writeFile(input, file.stream(), { mode: 0o600, signal: abortSignal });
    const { stdout } = await run(
      "ffmpeg",
      [
        "-nostdin",
        "-v",
        "error",
        "-protocol_whitelist",
        "file",
        "-format_whitelist",
        "matroska,webm,mov,mp3,wav,ogg,flac,aac,aiff,asf,amr,avi,mpeg,mpegts",
        "-i",
        input,
        "-map",
        "0:a:0",
        "-map_metadata",
        "-1",
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        ...(voiceMode
          ? ["-t", String(maxVoiceSeconds + 1), "-c:a", "pcm_s16le"]
          : ["-c:a", "libmp3lame", "-b:a", "48k"]),
        "-stats_period",
        "60",
        "-progress",
        "pipe:1",
        output,
      ],
      {
        signal: abortSignal,
        env: { PATH: process.env.PATH },
        ...(voiceMode && { timeout: 90_000 }),
      },
    );
    const elapsed = Array.from(stdout.matchAll(/^out_time_us=(\d+)$/gm)).at(
      -1,
    )?.[1];
    const duration = Number(elapsed) / 1_000_000;
    if (!(duration > 0) || (voiceMode && duration > maxVoiceSeconds))
      throw new Error();
    if (voiceMode === "validate") return;
    return {
      audio: await readFile(output, { signal: abortSignal }),
      mediaType: voiceMode ? "audio/wav" : "audio/mpeg",
      duration,
    };
  } catch {
    abortSignal.throwIfAborted();
    throw new Error("TRANSCRIPTION_AUDIO_INVALID");
  } finally {
    await rm(directory, { force: true, recursive: true });
  }
}
