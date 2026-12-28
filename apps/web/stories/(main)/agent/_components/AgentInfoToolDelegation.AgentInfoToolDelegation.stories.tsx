import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { AgentInfoToolDelegation } from "../../../../app/(main)/agent/_components/AgentInfoToolDelegation";
const meta = {
  title: "Web/(main)/agent/AgentInfoToolDelegation",
  component: AgentInfoToolDelegation,
  args: { scope: "workspace" },
} satisfies Meta<typeof AgentInfoToolDelegation>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const AllAgents: Story = { args: { scope: "user", editRoleId: "role" } };
