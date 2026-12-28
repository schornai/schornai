import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DeleteWorkspace } from "../../../../../app/(settings)/settings/workspace/_components/DeleteWorkspace";
import { openDialog } from "../../../../../.storybook/interaction-helpers";

const meta = {
  title: "Web/(settings)/settings/workspace/DeleteWorkspace",
  component: DeleteWorkspace,
  args: {
    workspaceId: "11111111-1111-4111-8111-111111111111",
    name: "Projektplanung",
  },
} satisfies Meta<typeof DeleteWorkspace>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Confirmation: Story = { play: openDialog };
