import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen } from "storybook/test";
import { useEffect, useState } from "react";
import { AgentEditorRoleDelegation } from "../../../../app/(main)/agent/_components/AgentEditorRoleDelegation";
import { useAgentEditor } from "../../../../app/(main)/agent/_components/AgentEditor";
const role = {
  id: "delegation-role",
  prompt: "",
  documentRepositoryMounts: [],
  toolDelegation: { active: true, scope: "workspace" as const },
};
const meta = {
  title: "Web/(main)/agent/AgentEditorRoleDelegation",
  component: AgentEditorRoleDelegation,
  args: { role },
  render: function Interactive(args) {
    const [currentRole, setCurrentRole] = useState(args.role);
    useEffect(() => setCurrentRole(args.role), [args.role]);
    mocked(useAgentEditor).mockReturnValue({
      setAgentRole: (_id, update) => {
        if (update) setCurrentRole(update);
      },
    } as ReturnType<typeof useAgentEditor>);
    return <AgentEditorRoleDelegation {...args} role={currentRole} />;
  },
} satisfies Meta<typeof AgentEditorRoleDelegation>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const AllAgents: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox"));
    await userEvent.click(
      await screen.findByRole("option", { name: "Alle Agenten des Benutzers" }),
    );
    await expect(canvas.getByRole("combobox")).toHaveTextContent(
      "Alle Agenten des Benutzers",
    );
  },
};
