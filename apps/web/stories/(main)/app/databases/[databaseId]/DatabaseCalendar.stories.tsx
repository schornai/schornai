import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseCalendar } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseCalendar";
import { expect, within } from "storybook/test";
import { films, showings } from "./fixtures";

const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseCalendar",
  component: DatabaseCalendar,
  args: {
    table: showings,
    dateColumn: showings.columns[1]!,
    initialDate: "2026-03-30",
    label: (row) =>
      String(films.rows.find(({ id }) => id === row.values.film)?.values.title),
    canMove: (): boolean => true,
    onMove: async () => true,
  },
} satisfies Meta<typeof DatabaseCalendar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Month: Story = {};
export const Week: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "Woche" }));
    await expect(canvas.getByText("Ganztägig")).toBeVisible();
    await expect(canvas.getByText("Metropolis")).toBeVisible();
  },
};
export const Day: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "Tag" }));
    await expect(canvas.getByText("Metropolis")).toBeVisible();
    await expect(canvas.queryByText("Der General")).toBeNull();
  },
};
export const Year: Story = {
  args: { canMove: () => false },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "Jahr" }));
    await expect(canvas.getByText("Dezember")).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: /Metropolis/ }),
    ).toBeNull();
  },
};
export const Move: Story = {
  play: async ({ canvas, userEvent, canvasElement }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: /Die Reise zum Mond/ }),
    );
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole("dialog"),
    );
    await expect(dialog.getByLabelText("Beginn")).toHaveValue("2026-03-30");
    await expect(dialog.getByLabelText("Uhrzeit")).toHaveValue("19:30");
  },
};
