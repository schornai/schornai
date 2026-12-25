import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { StorageHtmlFrame } from "../../app/_components/StorageHtmlFrame";
import {
  htmlFile,
  htmlStorage,
  htmlPreviewResult,
} from "../../.storybook/storage-html-preview-fixtures";

const meta = {
  tags: ["async-component"],
  title: "Web/StorageHtmlFrame",
  component: StorageHtmlFrame,
  args: { storage: htmlStorage, path: htmlFile.path, className: "h-80 w-full" },
  parameters: { serviceFixtures: { actionResult: htmlPreviewResult } },
} satisfies Meta<typeof StorageHtmlFrame>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelector("iframe")).toHaveAttribute(
        "sandbox",
        "allow-scripts",
      ),
    );
  },
};
export const Error: Story = {
  parameters: { scenario: "error" },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelector('[role="alert"]')).toBeVisible(),
    );
  },
};
