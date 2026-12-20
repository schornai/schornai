import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseView } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseView";
import { journal, reviews, serviceFixtures } from "./fixtures";
import { expect, within, userEvent } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseView",
  component: DatabaseView,
  args: { database: journal, canWrite: true, canConfigure: true },
  parameters: { serviceFixtures },
} satisfies Meta<typeof DatabaseView>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Reviews: Story = { args: { tableId: reviews.id } };
export const Empty: Story = { args: { database: { ...journal, tables: [] } } };
export const NewTable: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Neue Tabelle" }),
    );
    await expect(
      await within(document.body).findByRole("dialog"),
    ).toBeVisible();
  },
};
export const EditCell: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: "Titel in Zeile 1 bearbeiten",
      }),
    );
    const dialog = await within(document.body).findByRole("dialog");
    await expect(within(dialog).getByRole("textbox")).toHaveValue(
      "Die Reise zum Mond",
    );
  },
};
