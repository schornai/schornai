import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseEditor } from "../../../../app/(main)/app/databases/_components/DatabaseEditor";
import { database, workspace } from "./fixtures";
import { expect, within, userEvent } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/DatabaseEditor",
  component: DatabaseEditor,
  args: { workspaces: [workspace], theme: { version: "theme-v2" } },
} satisfies Meta<typeof DatabaseEditor>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Settings: Story = {
  args: { initial: database },
  parameters: {
    nextjs: { navigation: { query: { view: "settings" } } },
    serviceFixtures: { actionResult: { globalId: "kinoclub/filmtagebuch" } },
  },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByDisplayValue("kinoclub/filmtagebuch"),
    ).toBeVisible();
  },
};
export const ConfirmDelete: Story = {
  args: { initial: database },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Datenbank löschen" }),
    );
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole("alertdialog"),
    ).toHaveTextContent(database.name);
  },
};
