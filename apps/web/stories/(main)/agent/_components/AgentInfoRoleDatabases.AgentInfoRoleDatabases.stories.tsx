import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent } from "storybook/test";
import { AgentInfoRoleDatabases } from "../../../../app/(main)/agent/_components/AgentInfoRoleDatabases";
import {
  databaseCatalog,
  mounts,
} from "../../../../.storybook/agent-database-fixtures";

const meta = {
  title: "Web/(main)/agent/AgentInfoRoleDatabases",
  component: AgentInfoRoleDatabases,
  args: { mounts, databases: databaseCatalog, editRoleId: "films" },
} satisfies Meta<typeof AgentInfoRoleDatabases>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Collapsed: Story = {};
export const Tables: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Datenbanken" }));
    await expect(
      await canvas.findByText("Filmtagebuch · Kritiken"),
    ).toBeVisible();
  },
};
export const AllTables: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByLabelText("Datenbankzugriff bearbeiten"),
    ).toBeNull();
    await userEvent.click(
      canvas.getByRole("button", {
        name: "Datenbankzugriffe ein- oder ausblenden",
      }),
    );
    await expect(
      await canvas.findByText(
        "Filmtagebuch · Alle aktuellen und künftigen Tabellen",
      ),
    ).toBeVisible();
  },
  args: {
    mounts: [{ ...mounts[0]!, tableId: undefined }],
    editRoleId: undefined,
  },
};
