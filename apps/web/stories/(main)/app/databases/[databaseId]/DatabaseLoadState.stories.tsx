import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { DatabaseLoadState } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseLoadState";

const meta = {
  component: DatabaseLoadState,
  decorators: [
    (Story) => (
      <main className="flex min-h-screen flex-col">
        <Story />
      </main>
    ),
  ],
  title: "Web/(main)/app/databases/[databaseId]/DatabaseLoadState",
} satisfies Meta<typeof DatabaseLoadState>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Tabelle wird geladen",
    );
  },
};

export const Failed: Story = {
  args: { onRetry: fn() },
  play: async ({ canvas, args, userEvent }) => {
    await expect(canvas.getByRole("alert")).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Erneut versuchen" }),
    );
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};
