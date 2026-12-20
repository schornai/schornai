import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseGrid } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseGrid";
import { journal, films, serviceFixtures } from "./fixtures";
import { expect, within, userEvent } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseGrid",
  component: DatabaseGrid,
  args: {
    database: journal,
    table: films,
    canWrite: true,
    canConfigure: false,
  },
  parameters: { serviceFixtures },
} satisfies Meta<typeof DatabaseGrid>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Editor: Story = {};
export const SortMenu: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sortieren" }));
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole(
        "menuitemradio",
        {
          name: "Bewertung · Absteigend",
        },
      ),
    ).toBeVisible();
  },
};
export const GroupMenu: Story = {
  args: {
    table: {
      ...films,
      columns: films.columns.map((column) =>
        column.id === "rating"
          ? { ...column, name: "Bewertung beim ersten Kinobesuch" }
          : column,
      ),
    },
  },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Gruppieren" }));
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole(
        "menuitemradio",
        {
          name: "Bewertung beim ersten Kinobesuch",
        },
      ),
    ).toBeVisible();
  },
};
export const Grouped: Story = {
  args: { preferences: { group: "genre", sort: "year:desc" } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getAllByText("Die Reise zum Mond"),
    ).toHaveLength(2);
  },
};
export const ReadOnly: Story = {
  args: { canWrite: false },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole("button", { name: "Neue Zeile" }),
    ).toBeNull();
  },
};
export const RemoveRow: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getAllByRole("button", {
        name: "Zeile löschen",
      })[0]!,
    );
    await expect(
      await within(document.body).findByRole("alertdialog"),
    ).toBeVisible();
  },
};
