import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseViewContent } from "../../../../../app/(main)/app/databases/[databaseId]/_components/DatabaseViewContent";
import { planning, planningDatabase, serviceFixtures } from "./fixtures";
const meta = {
  title: "Web/(main)/app/databases/[databaseId]/DatabaseViewContent",
  component: DatabaseViewContent,
  args: {
    database: planningDatabase,
    table: planning,
    view: planning.views![0]!,
    userId: "max",
    canWrite: true,
    canConfigure: true,
  },
  parameters: { serviceFixtures },
} satisfies Meta<typeof DatabaseViewContent>;
export default meta;
type Story = StoryObj<typeof meta>;
export const MissingColumn: Story = {
  args: {
    view: {
      kind: "kanban",
      id: "missing",
      name: "Organisation",
      groupColumnId: "removed",
    },
  },
};
export const ConfirmDelete: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Ansicht löschen" }),
    );
  },
};
