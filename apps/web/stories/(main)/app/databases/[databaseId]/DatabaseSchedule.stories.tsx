import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type {
  DatabaseColumn,
  DatabaseTable,
} from "@schornio/aibox-package-database/database/_types";
import { DatabaseSchedule } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseSchedule";
import { expect, waitFor } from "storybook/test";
import { useArgs } from "storybook/preview-api";

const startColumn: DatabaseColumn = {
  id: "start",
  name: "Beginn",
  type: "date",
  timeColumnId: "time",
};
const endColumn: DatabaseColumn = { id: "end", name: "Ende", type: "date" };
const progressColumn: DatabaseColumn = {
  id: "progress",
  name: "Fortschritt",
  type: "percent",
};
const duration: DatabaseColumn = {
  id: "length",
  name: "Dauer",
  type: "duration",
};
const table: DatabaseTable = {
  id: "festival",
  name: "Filmfestival",
  columns: [
    { id: "name", name: "Aufgabe", type: "text" },
    startColumn,
    { id: "time", name: "Uhrzeit", type: "time" },
    endColumn,
    duration,
    progressColumn,
  ],
  rows: [
    {
      id: "festival",
      values: {
        name: "Stummfilmtage",
        start: "2026-04-04",
        end: "2026-04-07",
        length: 345600,
        progress: 25,
      },
    },
    {
      id: "book",
      values: {
        name: "Kinosaal reservieren",
        start: "2026-03-30",
        end: "2026-03-30",
        length: 86400,
        progress: 100,
      },
    },
    {
      id: "ads",
      values: {
        name: "Plakate aufhängen",
        start: "2026-03-31",
        end: "2026-04-03",
        length: 345600,
        progress: 75,
      },
    },
    {
      id: "sell",
      values: {
        name: "Kartenvorverkauf",
        start: "2026-03-31",
        end: "2026-04-05",
        length: 518400,
        progress: 50,
      },
    },
    {
      id: "opening",
      values: {
        name: "Eröffnung",
        start: "2026-04-04",
        time: "16:30",
        end: "2026-04-04",
        length: 3600,
        progress: 0,
      },
    },
    {
      id: "play",
      values: {
        name: "Die Reise zum Mond",
        start: "2026-04-04",
        time: "19:30",
        end: "2026-04-04",
        length: 900,
      },
    },
    { id: "end", values: { name: "Nachbesprechung", start: "2026-04-08" } },
  ],
};

const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseSchedule",
  component: DatabaseSchedule,
  args: {
    table,
    kind: "gantt",
    startColumn,
    endColumn,
    label: (row) => String(row.values.name),
  },
} satisfies Meta<typeof DatabaseSchedule>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Gantt: Story = {
  args: { progressColumn },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("table", { name: "Gantt-Diagramm" }),
    ).toBeVisible();
    await expect(canvas.getByText("Kartenvorverkauf")).toBeVisible();
  },
};
const predecessorColumn: DatabaseColumn = {
  id: "after",
  name: "Vorgänger",
  type: "link",
  targetTableId: table.id,
};
export const Dependencies: Story = {
  args: {
    canMove: () => true,
    predecessorColumn,
    progressColumn,
    endColumn: duration,
    table: {
      ...table,
      columns: [...table.columns, predecessorColumn],
      rows: [
        {
          id: "book",
          values: {
            name: "Kinosaal reservieren",
            start: "2026-03-30",
            length: 86400,
            progress: 100,
          },
        },
        {
          id: "posters",
          values: {
            name: "Plakate aufhängen",
            start: "2026-03-31",
            length: 172800,
            progress: 75,
            after: "book",
          },
        },
        {
          id: "tickets",
          values: {
            name: "Kartenvorverkauf",
            start: "2026-04-02",
            length: 172800,
            progress: 40,
            after: "book",
          },
        },
        {
          id: "opening",
          values: {
            name: "Eröffnung",
            start: "2026-04-04",
            time: "16:30",
            length: 0,
            after: "tickets",
          },
        },
        {
          id: "film",
          values: {
            name: "Die Reise zum Mond",
            start: "2026-04-04",
            time: "19:30",
            length: 3600,
            after: "opening",
          },
        },
      ],
    },
  },
  render: function EditableGantt(args) {
    const [, update] = useArgs();
    return (
      <DatabaseSchedule
        {...args}
        onMove={async (row, values) => {
          update({
            table: {
              ...args.table,
              rows: args.table.rows.map((item) =>
                item.id === row.id ? { ...row, values } : item,
              ),
            },
          });
          return true;
        }}
      />
    );
  },
  play: async ({ canvas }) => {
    const chart = canvas.getByRole("table", { name: "Gantt-Diagramm" });
    await expect(
      canvas.getAllByTitle("Vorgänger Kinosaal reservieren"),
    ).toHaveLength(2);
    await waitFor(() =>
      expect(chart.querySelectorAll("path[marker-end]")).toHaveLength(4),
    );
  },
};

export const Resize: Story = {
  ...Dependencies,
  play: async ({ canvas, userEvent }) => {
    const end = canvas.getByRole("button", {
      name: "Ende von „Plakate aufhängen“ ändern",
    });
    end.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(
      await canvas.findByText(/31\.03\.\s*–\s*02\.04\.2026/),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "„Eröffnung“ verschieben" }),
    ).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Ende von „Eröffnung“ ändern" }),
    ).toBeNull();
  },
};

export const Timeline: Story = {
  args: { kind: "timeline", endColumn: duration },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText(/Nicht eingeplant/));
    await expect(canvas.getByText("Nachbesprechung")).toBeVisible();
  },
};
export const Empty: Story = { args: { table: { ...table, rows: [] } } };
