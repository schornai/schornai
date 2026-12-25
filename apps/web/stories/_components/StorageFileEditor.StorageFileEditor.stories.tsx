import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { StorageFileEditor } from "../../app/_components/StorageFileEditor";
import { htmlSource } from "../../.storybook/storage-html-preview-fixtures";
const meta = {
  title: "Web/StorageFileEditor",
  component: StorageFileEditor,
  args: {
    path: "index.html",
    value: htmlSource,
    readOnly: false,
    onSave: fn(),
    onChange: fn(),
  },
  decorators: [
    (Story) => (
      <div className="h-[480px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await waitFor(
      () =>
        expect(
          canvasElement.querySelector(".monaco-editor .view-line"),
        ).toBeVisible(),
      { timeout: 10000 },
    );
  },
} satisfies Meta<typeof StorageFileEditor>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const ReadOnly: Story = { args: { readOnly: true } };
