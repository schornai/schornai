import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { StorageMediaPreview } from "../../app/_components/StorageMediaPreview";

const meta = {
  title: "Web/StorageMediaPreview",
  component: StorageMediaPreview,
  decorators: [
    (Story) => (
      <div className="flex h-[60vh] w-full flex-col">
        <Story />
      </div>
    ),
  ],
  args: {
    fileObject: {
      type: "audio/webm;codecs=opus",
      name: "Aufnahme.webm",
      path: "Aufnahme.webm",
      createdAtISO: "2026-01-15T12:00:00.000Z",
      file: true,
      size: 124000,
      updatedAtISO: "2026-01-15T12:00:00.000Z",
    },
    storage: {
      type: "activity-transcription",
      activityId: "11111111-1111-4111-8111-111111111111",
      transcriberId: "22222222-2222-4222-8222-222222222222",
    },
  },
} satisfies Meta<typeof StorageMediaPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const AudioWebM: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('[data-slot="audio-spectrum"]'),
    ).toBeVisible();
    await expect(canvasElement.querySelector("video")).not.toBeVisible();
  },
};

export const VideoWebM: Story = {
  args: {
    fileObject: { ...meta.args.fileObject, type: "video/webm" },
    storage: {
      type: "documentRepository",
      documentRepositoryId: "11111111-1111-4111-8111-111111111111",
      workspaceId: "22222222-2222-4222-8222-222222222222",
    },
  },
  parameters: {
    contextFixtures: { useMediaPlayerContext: { hasVideo: true } },
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("video")).toBeVisible();
    await expect(
      canvasElement.querySelector('[data-slot="audio-spectrum"]'),
    ).toBeNull();
  },
};
