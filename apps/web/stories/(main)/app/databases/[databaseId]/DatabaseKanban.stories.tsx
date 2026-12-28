import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseKanban } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseKanban";
import { films, planning, showings } from "./fixtures";
import { expect, within } from "storybook/test";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseKanban",
  component: DatabaseKanban,
  args: {
    table: planning,
    tables: [planning],
    groupColumn: planning.columns.find((c) => c.id === "status")!,
    label: (row) => String(row.values.title),
    canMove: (): boolean => false,
    onMove: async () => true,
  },
} satisfies Meta<typeof DatabaseKanban>;
export default meta;
type Story = StoryObj<typeof meta>;
export const ReadOnly: Story = {};
const screenings = {
  ...showings,
  rows: [
    ...showings.rows.slice(0, 2),
    { id: "open", values: { venue: "Gartenbaukino" } },
  ],
};
export const LinkedRecords: Story = {
  args: {
    table: {
      ...screenings,
      kanbanColumnOrder: [
        films.rows[1]!.id,
        films.rows[0]!.id,
        films.rows[2]!.id,
        null,
      ],
    },
    tables: [screenings, { ...films, rows: films.rows.slice(0, 3) }],
    groupColumn: showings.columns.find((column) => column.id === "film")!,
    label: (row) => String(row.values.venue),
    canMove: () => true,
    onReorder: () => {},
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: /^Spalte .* verschieben$/ })[0],
    ).toHaveAccessibleName("Spalte „Metropolis“ verschieben");
    const moon = canvas.getByRole("region", { name: "Die Reise zum Mond" });
    await expect(within(moon).getByText("Stadtkino")).toBeVisible();
    const empty = canvas.getByRole("region", { name: "Der General" });
    await expect(within(empty).getByText("0")).toBeVisible();
    const unassigned = canvas.getByRole("region", { name: "Ohne Zuordnung" });
    await expect(within(unassigned).getByText("Gartenbaukino")).toBeVisible();
  },
};
