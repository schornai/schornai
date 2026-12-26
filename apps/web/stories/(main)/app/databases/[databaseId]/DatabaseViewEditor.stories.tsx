import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { DatabaseTable } from "@schornio/aibox-package-database/database/_types";
import { DatabaseViewEditor } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseViewEditor";
import {
  planning,
  planningDatabase,
  serviceFixtures,
  films,
  journal,
} from "./fixtures";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseViewEditor",
  component: DatabaseViewEditor,
  args: { database: planningDatabase, table: planning, onClose: () => {} },
  parameters: { serviceFixtures },
} satisfies Meta<typeof DatabaseViewEditor>;
export default meta;
type Story = StoryObj<typeof meta>;
const program: DatabaseTable = {
  ...planning,
  columns: [
    ...planning.columns,
    {
      id: "previous",
      name: "Vorherige Vorstellung",
      type: "link",
      targetTableId: planning.id,
    },
  ],
  views: planning.views?.map((view) =>
    view.kind === "gantt" ? { ...view, predecessorColumnId: "previous" } : view,
  ),
};
export const EditGantt: Story = {
  args: {
    database: { ...planningDatabase, tables: [program] },
    table: program,
    view: program.views?.find(({ kind }) => kind === "gantt"),
  },
};
export const MissingDates: Story = {
  args: { database: journal, table: films },
};
