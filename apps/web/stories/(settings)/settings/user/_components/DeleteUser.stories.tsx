import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DeleteUser } from "../../../../../app/(settings)/settings/user/_components/DeleteUser";
import { openDialog } from "../../../../../.storybook/interaction-helpers";

const meta = {
  title: "Web/(settings)/settings/user/DeleteUser",
  component: DeleteUser,
  args: {
    userId: "11111111-1111-4111-8111-111111111111",
    name: "alex@example.test",
    isSSO: false,
  },
} satisfies Meta<typeof DeleteUser>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Confirmation: Story = { play: openDialog };
export const SSO: Story = {
  args: {
    isSSO: true,
    name: "alexandra.schneider@projektorganisation.example.test",
  },
  play: openDialog,
};
