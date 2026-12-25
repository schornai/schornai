import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, within } from "storybook/test";
import { DatabaseColumnView } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseColumnView";
import { columnLayout } from "../../../../../app/(main)/app/databases/[databaseId]/_components/tableDisplay";
import { films, showings } from "./fixtures";

const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseColumnView",
  component: DatabaseColumnView,
  args: {
    columns: films.columns,
    layout: columnLayout(films.columns),
    onApply: fn(),
  },
} satisfies Meta<typeof DatabaseColumnView>;
export default meta;
type Story = StoryObj<typeof meta>;
export const LinkedDate: Story = {
  args: { columns: showings.columns, layout: columnLayout(showings.columns) },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Ansicht" }));
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    await expect(
      dialog.getByRole("switch", { name: /getrennt anzeigen/ }),
    ).not.toBeChecked();
  },
};
export const Visibility: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Ansicht" }));
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    const year = dialog.getByRole("switch", { name: "Jahr" });
    await userEvent.click(year);
    await expect(year).not.toBeChecked();
  },
};
