import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseList } from "../../../../app/(main)/app/databases/_components/DatabaseList";
import { database, workspace, favorites } from "./fixtures";
import { expect, within, userEvent, waitFor } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/DatabaseList",
  component: DatabaseList,
  args: {
    databases: [
      database,
      {
        ...database,
        name: "Programm",
        id: "11111111-1111-4111-8111-111111111113",
        description: "Vorschläge für den nächsten Filmabend.",
        icon: { type: "icon-lucide", iconName: "list-video" },
        color: { type: "color-oklch-hue", oklchHue: 125 },
      },
    ],
    workspaces: [workspace],
    favorites,
  },
} satisfies Meta<typeof DatabaseList>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Table: Story = {
  args: { preferences: { view: "table", group: "favorite", sort: "name:asc" } },
};
export const Empty: Story = { args: { databases: [] } };
export const ReadOnly: Story = {
  args: { workspaces: [{ ...workspace, claim: "user" }] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.queryByRole("link", { name: "Neue Datenbank" }),
    ).not.toBeInTheDocument();
    await expect(canvasElement.querySelector('a[href$="/edit"]')).toBeNull();
    await userEvent.type(canvas.getByRole("textbox"), "Programm");
    await waitFor(() =>
      expect(canvas.queryByText("Filmtagebuch")).not.toBeInTheDocument(),
    );
  },
};
