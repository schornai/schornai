import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fireEvent, fn, waitFor, within } from "storybook/test";
import { StorageFileEditor } from "../../app/_components/StorageFileEditor";
import { htmlSource } from "../../.storybook/storage-html-preview-fixtures";
const meta = {
  tags: ["async-component"],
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
export const MultiCursor: Story = {
  args: {
    path: "programm.txt",
    value: "Kino am See\nKino im Park\nKino im Hof",
  },
  play: async (context) => {
    await meta.play(context);
    const { canvasElement } = context;
    const input = within(canvasElement).getByRole("textbox");
    input.focus();
    const mac = navigator.userAgent.includes("Macintosh");
    for (const count of [1, 2]) {
      // Monaco reads the numeric keyCode, which userEvent.keyboard omits.
      await fireEvent.keyDown(input, {
        key: "d",
        keyCode: 68,
        metaKey: mac,
        ctrlKey: !mac,
      });
      await waitFor(() =>
        expect(canvasElement.querySelectorAll(".selected-text")).toHaveLength(
          count,
        ),
      );
    }
    input.blur();
    // Let Monaco's temporary search options disappear before the screenshot.
    await waitFor(
      () =>
        expect(
          canvasElement.querySelector(".findOptionsWidget"),
        ).not.toBeVisible(),
      { timeout: 5000 },
    );
  },
};
