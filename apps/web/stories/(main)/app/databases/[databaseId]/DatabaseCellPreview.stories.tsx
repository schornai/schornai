import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseCellPreview } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseCellPreview";
import { films, journal } from "./fixtures";
import { expect } from "storybook/test";

const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseCellPreview",
  component: DatabaseCellPreview,
  args: {
    column: films.columns[2]!,
    value: films.rows[0]!.values.genre,
    text: "Abenteuer, Science-Fiction",
    attachmentsUrl: `/api/databases/${journal.id}/${films.id}/attachments`,
  },
} satisfies Meta<typeof DatabaseCellPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Multiple: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Abenteuer")).toBeVisible();
    await expect(canvas.getByText("Science-Fiction")).toBeVisible();
  },
};
