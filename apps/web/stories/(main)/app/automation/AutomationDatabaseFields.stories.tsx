import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { AutomationDatabaseFields } from "../../../../app/(main)/app/automation/_components/AutomationDatabaseFields";
import { databaseCatalog } from "../../../../.storybook/agent-database-fixtures";
import { databaseAutomation } from "./fixtures";

const meta = {
  title: "Web/(main)/app/automation/AutomationDatabaseFields",
  component: AutomationDatabaseFields,
  args: {
    trigger: databaseAutomation.trigger,
    databases: databaseCatalog,
    onChange: () => {},
  },
} satisfies Meta<typeof AutomationDatabaseFields>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Unavailable: Story = { args: { databases: [] } };
export const Incomplete: Story = {
  args: {
    trigger: { type: "database", databaseId: "", tableId: "", events: [] },
    invalidEvents: true,
    invalidTable: true,
  },
};
