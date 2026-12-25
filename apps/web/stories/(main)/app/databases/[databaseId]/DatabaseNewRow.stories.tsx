import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseNewRow } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseCellEditor";
import { films, journal, serviceFixtures } from "./fixtures";
import { expect, fn, userEvent, within } from "storybook/test";

const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseNewRow",
  component: DatabaseNewRow,
  args: {
    database: journal,
    tableId: films.id,
    columns: films.columns,
    onClose: fn(),
  },
  parameters: { serviceFixtures },
} satisfies Meta<typeof DatabaseNewRow>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Create: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const create = await body.findByRole("button", { name: "Erstellen" });
    await expect(create).toBeDisabled();
    await userEvent.type(body.getByLabelText("Titel"), "Metropolis");
    await userEvent.type(body.getByLabelText("Jahr"), "1927");
    await userEvent.click(
      body.getByRole("checkbox", { name: "Science-Fiction" }),
    );
    await expect(create).toBeEnabled();
  },
};
