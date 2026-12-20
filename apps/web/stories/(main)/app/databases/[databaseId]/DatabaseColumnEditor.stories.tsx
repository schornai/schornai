import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseColumnEditor } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseColumnEditor";
import { journal, films, reviews } from "./fixtures";
import { expect, fn, within } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseColumnEditor",
  component: DatabaseColumnEditor,
  args: { database: journal, table: films, onRemove: fn(), onClose: fn() },
  parameters: {},
} satisfies Meta<typeof DatabaseColumnEditor>;
export default meta;
type Story = StoryObj<typeof meta>;
export const NewColumn: Story = {};
export const Year: Story = {
  args: { column: films.columns[1]! },
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body);
    await expect(
      await dialog.findByRole("switch", {
        name: "Tausendertrennzeichen anzeigen",
      }),
    ).not.toBeChecked();
  },
};
export const Currency: Story = {
  args: { table: reviews, column: reviews.columns[3]! },
};
export const NewTimeColumn: Story = {
  args: { table: reviews, column: reviews.columns[2]! },
  play: async ({ canvasElement, userEvent }) => {
    const dialog = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await dialog.findByRole("combobox", { name: "Uhrzeit verknüpfen" }),
    );
    await userEvent.click(
      await dialog.findByRole("option", { name: "Neue Uhrzeitspalte anlegen" }),
    );
    await expect(
      await dialog.findByLabelText("Name der Uhrzeitspalte"),
    ).toHaveValue("Datum · Uhrzeit");
  },
};
export const Selection: Story = { args: { column: films.columns[2]! } };
export const Attachment: Story = {
  args: {
    column: {
      id: "file",
      type: "attachment",
      name: "Plakate",
      multiple: true,
      imagesOnly: true,
    },
  },
};
