// @vitest-environment jsdom
import "./client-setup";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorageMediaPreview } from "../../apps/web/app/_components/StorageMediaPreview";
import { storageFileUrl } from "../../apps/web/lib/storageFileUrl";

const storage = {
  type: "activity-transcription",
  activityId: "meeting",
  transcriberId: "recorder",
} as const;
const recording = {
  file: true,
  name: "Audio #1.webm",
  path: "/Aufnahmen/Audio #1.webm",
  type: "audio/webm;codecs=opus",
  size: 1024,
  createdAtISO: "2026-01-15T12:00:00.000Z",
  updatedAtISO: "2026-01-15T12:00:00.000Z",
} as const;

function preview(type: string = recording.type) {
  const view = render(
    <StorageMediaPreview
      fileObject={{ ...recording, type }}
      storage={storage}
    />,
  );
  const media = view.container.querySelector("video")!;
  const spectrum = () =>
    view.container.querySelector('[data-slot="audio-spectrum"]');
  return { ...view, media, spectrum };
}

function audioGraph(resume?: () => Promise<void>) {
  const destination = {};
  const connect = vi.fn();
  const createSource = vi.fn(() => ({ connect }));
  const close = vi.fn(async () => {});
  const read = vi.fn((bins: Uint8Array) => bins.fill(255));
  vi.stubGlobal(
    "AudioContext",
    class {
      state = resume ? "suspended" : "running";
      resume = resume;
      destination = destination;
      close = close;
      createMediaElementSource = createSource;
      createAnalyser() {
        return { frequencyBinCount: 1024, getByteFrequencyData: read };
      }
    },
  );
  return { createSource, destination, connect, close, read };
}

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});
afterEach(cleanup);

describe("storage media preview", () => {
  it("uses the recorder MIME before metadata and escapes each path segment", () => {
    const { media, spectrum } = preview();
    expect(spectrum()).not.toBeNull();
    expect(media.classList.contains("hidden")).toBe(true);
    expect(media.getAttribute("src")).toBe(
      "/api/storage/realtime_files/activity_transcription__meeting_recorder/Aufnahmen/Audio%20%231.webm",
    );
    expect(
      storageFileUrl(
        {
          type: "documentRepository",
          workspaceId: "workspace",
          documentRepositoryId: "documents",
        },
        "Fotos/Urlaub #2.png",
      ),
    ).toBe(
      "/api/storage/database_files/workspace/documents/Fotos/Urlaub%20%232.png",
    );
    fireEvent.click(screen.getByRole("button", { name: "labelPlay" }));
    expect(media.play).toHaveBeenCalledOnce();
    fireEvent.playing(media);
    expect(screen.getByRole("button", { name: "labelPause" })).toBeTruthy();
  });

  it("shows a real picture track even if it arrives late or has an audio MIME", () => {
    const graph = audioGraph();
    const { media, spectrum } = preview();
    fireEvent.loadedMetadata(media);
    expect(spectrum()).not.toBeNull();
    Object.defineProperties(media, {
      videoWidth: { value: 320 },
      videoHeight: { value: 180 },
    });
    fireEvent(media, new Event("resize"));
    fireEvent.playing(media);
    expect(media.classList.contains("hidden")).toBe(false);
    expect(spectrum()).toBeNull();
    expect(graph.createSource).not.toHaveBeenCalled();
  });

  it("visualizes real samples for audio-only WebM marked as video, reusing one graph on replay", () => {
    vi.useFakeTimers();
    const graph = audioGraph();
    const { media, spectrum, unmount } = preview("video/webm");
    expect(spectrum()).toBeNull();
    fireEvent.loadedMetadata(media);
    expect(spectrum()).not.toBeNull();
    expect(media.classList.contains("hidden")).toBe(true);
    fireEvent.playing(media);
    act(() => vi.advanceTimersByTime(80));
    expect(graph.createSource).toHaveBeenCalledWith(media);
    expect(graph.connect).toHaveBeenCalledWith(graph.destination);
    expect(spectrum()!.querySelector("span")!.style.height).toBe("100%");
    fireEvent.pause(media);
    graph.read.mockClear().mockImplementation((bins) => bins.fill(0));
    act(() => vi.advanceTimersByTime(100));
    expect(graph.read).not.toHaveBeenCalled();
    fireEvent.playing(media);
    act(() => vi.advanceTimersByTime(80));
    expect(graph.createSource).toHaveBeenCalledOnce();
    expect(spectrum()!.querySelector("span")!.style.height).toBe("0%");
    unmount();
    expect(graph.close).toHaveBeenCalledOnce();
  });

  it("does not attach a pending analyser after switching away", async () => {
    const graph = audioGraph(async () => {});
    const { media, unmount } = preview();
    fireEvent.playing(media);
    unmount();
    await Promise.resolve();
    expect(graph.createSource).not.toHaveBeenCalled();
    expect(graph.close).toHaveBeenCalledOnce();
  });

  it("keeps native audio playback when Web Audio is blocked", async () => {
    const graph = audioGraph(async () => {
      throw new Error("blocked");
    });
    const { media } = preview();
    fireEvent.playing(media);
    await Promise.resolve();
    expect(graph.createSource).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "labelPause" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
