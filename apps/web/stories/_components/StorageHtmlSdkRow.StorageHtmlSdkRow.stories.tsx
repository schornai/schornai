import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { StorageHtmlSdkRow } from "../../app/_components/StorageHtmlSdkRow";
import { expect } from "storybook/test";
import { watchlistChange } from "../../.storybook/storage-html-preview-fixtures";

const meta = {
  args: { row: watchlistChange, update: true },
  component: StorageHtmlSdkRow,
  decorators: [
    (Story) => (
      <div className="w-full max-w-md">
        <Story />
      </div>
    ),
  ],
  title: "Web/StorageHtmlSdkRow",
} satisfies Meta<typeof StorageHtmlSdkRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Expanded: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: /Weitere Felder|More fields/ }),
    );
    await expect(await canvas.findByText("Franz Müller")).toBeVisible();
    await expect(canvas.getByText("Watchlist")).toBeVisible();
  },
};
