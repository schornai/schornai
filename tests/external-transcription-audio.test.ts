import { afterEach, expect, it, vi } from "vitest";
import { access, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { prepareAudio } from "../apps/realtime/src/transcription/prepareAudio";
const ffmpeg = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:child_process")>();
  const { promisify } = await import("node:util");
  return {
    ...actual,
    execFile: Object.assign(vi.fn(), { [promisify.custom]: ffmpeg }),
  };
});
const request = {
  modelIdentifier: "external:test",
  file: new Blob(["source"]),
  abortSignal: new AbortController().signal,
};
afterEach(() => ffmpeg.mockReset());
it.each([undefined, "transcribe", "validate"] as const)(
  "extracts the audio track and cleans up for voice mode %s",
  async (voiceMode) => {
    let directory = "";
    ffmpeg.mockImplementation(async (command, args, options) => {
      expect(command).toBe("ffmpeg");
      expect(options.signal).toBe(request.abortSignal);
      expect(args).toEqual(
        expect.arrayContaining(["-protocol_whitelist", "file", "0:a:0", "-vn"]),
      );
      expect(args.includes("-t")).toBe(Boolean(voiceMode));
      const input = args[args.indexOf("-i") + 1];
      directory = dirname(input);
      expect(await readFile(input, "utf8")).toBe("source");
      await writeFile(args.at(-1), "audio");
      return { stdout: "out_time_us=300000000\nprogress=end\n" };
    });
    const prepared = await prepareAudio({ ...request, voiceMode });
    if (voiceMode === "validate") expect(prepared).toBeUndefined();
    else
      expect(prepared).toEqual({
        audio: Buffer.from("audio"),
        duration: 300,
        mediaType: voiceMode ? "audio/wav" : "audio/mpeg",
      });
    await expect(access(directory)).rejects.toThrow();
  },
);
it.each(["out_time_us=300000001", "out_time_us=0", "no duration"])(
  "rejects invalid decoded voice duration %s",
  async (stdout) => {
    ffmpeg.mockResolvedValue({ stdout });
    await expect(
      prepareAudio({ ...request, voiceMode: "validate" }),
    ).rejects.toThrow("TRANSCRIPTION_AUDIO_INVALID");
  },
);
it("does not return FFmpeg diagnostics or launch after cancellation", async () => {
  ffmpeg.mockRejectedValue(new Error("private-path"));
  await expect(prepareAudio(request)).rejects.toThrow(
    /^TRANSCRIPTION_AUDIO_INVALID$/,
  );
  await expect(
    prepareAudio({
      ...request,
      abortSignal: AbortSignal.abort(new Error("cancelled")),
    }),
  ).rejects.toThrow("cancelled");
  expect(ffmpeg).toHaveBeenCalledOnce();
});
