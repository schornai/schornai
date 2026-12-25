import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen } from "storybook/test";
import { useState } from "react";
import { AgentEditorRoleDatabaseMounts } from "../../../../app/(main)/agent/_components/AgentEditorRoleDatabaseMounts";
import { useAgentEditor } from "../../../../app/(main)/agent/_components/AgentEditor";
import {
  databaseCatalog,
  mounts,
} from "../../../../.storybook/agent-database-fixtures";

const role = {
  id: "films",
  prompt: "",
  documentRepositoryMounts: [],
  databaseMounts: mounts,
};
const meta = {
  title: "Web/(main)/agent/AgentEditorRoleDatabaseMounts",
  component: AgentEditorRoleDatabaseMounts,
  args: { role },
  render: function Interactive({ role }) {
    const [current, setCurrent] = useState(role);
    mocked(useAgentEditor).mockReturnValue({
      relations: {
        databases: databaseCatalog,
        workspaces: [],
        connections: [],
        documentRepositories: [],
        models: [],
        theme: { version: "theme-v2", colors: [] },
      },
      hasValidationError: () => false,
      setAgent: () => {},
      setAgentRole: (_id, action) => {
        if (action) setCurrent(action);
      },
    });
    return <AgentEditorRoleDatabaseMounts role={current} />;
  },
} satisfies Meta<typeof AgentEditorRoleDatabaseMounts>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Tables: Story = {};
export const AllTables: Story = {
  args: {
    role: {
      ...role,
      databaseMounts: [{ ...mounts[0]!, tableId: undefined }],
      toolPlatformAccess: { active: true, level: "editor" },
    },
  },
};
export const ChangePermission: Story = {
  play: async ({ canvas, userEvent }) => {
    const permission = canvas.getAllByRole("combobox", {
      name: /Berechtigung|Permission/,
    })[0]!;
    await userEvent.click(permission);
    const option = /Lesen und schreiben|Read and write/;
    await userEvent.click(await screen.findByRole("option", { name: option }));
    await expect(permission).toHaveTextContent(option);
  },
};
