"use client";

import {
  MediaPlayerContext,
  useMediaPlayerContext,
} from "./transcription/MediaPlayerContext";
import type {
  Storage,
  StorageFileObject,
} from "@schornio/aibox-package-database/storage/_types";
import { useEffect, useState } from "react";
import { AudioLines } from "lucide-react";
import { MediaPlayer } from "./transcription/MediaPlayer";
import { createSpectrumReader } from "../../lib/audioSpectrum";
import { getFileCategory } from "@schornio/aibox-package-utils/getFileTypeLabel";
import { storageFileUrl } from "../../lib/storageFileUrl";

export function StorageMediaPreview({
  fileObject,
  storage,
}: {
  fileObject: StorageFileObject;
  storage: Storage;
}) {
  const filePath = storageFileUrl(storage, fileObject.path);
  return (
    <MediaPlayerContext
      key={filePath}
      filePath={filePath}
      videoHint={getFileCategory(fileObject.path, fileObject.type) === "video"}
    >
      <MediaPlayer
        filePath={filePath}
        mediaLabel={fileObject.name}
        audioPreview={<AudioSpectrum />}
      />
    </MediaPlayerContext>
  );
}

function AudioSpectrum() {
  const { videoRef, hasVideo } = useMediaPlayerContext();
  const [levels, setLevels] = useState<number[]>();

  useEffect(() => {
    const media = videoRef?.current;
    if (!media || !window.AudioContext) return;
    let context: AudioContext | undefined;
    let readSpectrum: (() => number[]) | undefined;
    let frame = 0;
    let lastDraw = -Infinity;
    let generation = 0;
    const draw = (time: number) => {
      if (readSpectrum && time - lastDraw >= 50) {
        setLevels(readSpectrum());
        lastDraw = time;
      }
      frame = requestAnimationFrame(draw);
    };
    const pause = () => {
      generation++;
      cancelAnimationFrame(frame);
    };
    const start = async () => {
      pause();
      if (media.videoWidth > 0) return;
      const request = generation;
      try {
        context ??= new AudioContext();
        if (context.state === "suspended") await context.resume();
        if (generation !== request || context.state !== "running") return;
        // A media element can only be attached once. Reuse its graph on replay
        // and keep native playback intact when Web Audio is unavailable.
        if (!readSpectrum) {
          const analyser = context.createAnalyser();
          analyser.fftSize = 2048;
          const source = context.createMediaElementSource(media);
          source.connect(context.destination);
          source.connect(analyser);
          readSpectrum = createSpectrumReader(analyser, 64);
        }
        frame = requestAnimationFrame(draw);
      } catch {
        // Metering is optional. Leave the player usable without it.
      }
    };
    const playing = () => void start();
    media.addEventListener("playing", playing);
    media.addEventListener("pause", pause);
    media.addEventListener("ended", pause);
    media.addEventListener("error", pause);
    if (!media.paused) playing();
    return () => {
      pause();
      media.removeEventListener("playing", playing);
      media.removeEventListener("pause", pause);
      media.removeEventListener("ended", pause);
      media.removeEventListener("error", pause);
      void context?.close().catch(() => {});
    };
  }, [videoRef]);

  if (hasVideo) return null;
  return (
    <div
      aria-hidden="true"
      data-slot="audio-spectrum"
      className="text-primary absolute inset-0 flex items-center justify-center"
    >
      <div className="flex h-3/5 max-h-64 w-4/5 max-w-3xl items-center justify-center gap-[0.5%]">
        {levels ? (
          levels.map((level, index) => (
            <span
              key={index}
              className="min-h-1 flex-1 rounded-full bg-current motion-safe:transition-[height] motion-safe:duration-75"
              style={{ height: `${level * 100}%` }}
            />
          ))
        ) : (
          <>
            <div className="h-px flex-1 bg-linear-to-l from-current to-transparent opacity-30" />
            <AudioLines className="mx-5 size-16 max-h-full" strokeWidth={1.5} />
            <div className="h-px flex-1 bg-linear-to-r from-current to-transparent opacity-30" />
          </>
        )}
      </div>
    </div>
  );
}
