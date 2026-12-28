import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseDeleteDialog } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseDeleteDialog";
import { films, journal, serviceFixtures } from "./fixtures";
import { expect, fn, within } from "storybook/test";

const column = films.columns[0]!;
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseDeleteDialog",
  component: DatabaseDeleteDialog,
  args: {
    target: {
      databaseId: journal.id,
      tableId: films.id,
      columnId: column.id,
      expectedColumn: column,
    },
    onCancel: fn(),
    onDeleted: fn(),
  },
  parameters: { serviceFixtures },
} satisfies Meta<typeof DatabaseDeleteDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Column: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      await body.findByRole("alertdialog", { name: "Spalte löschen" }),
    ).toBeVisible();
  },
};
