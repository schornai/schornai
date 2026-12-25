import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { DatabaseIconGroupActions } from "../../../../app/(main)/app/databases/_components/DatabaseIconGroupActions";
import { database, workspace, favorites } from "./fixtures";

const meta = {
  title: "Web/(main)/app/databases/DatabaseIconGroupActions",
  component: DatabaseIconGroupActions,
  args: { database, workspace, favorites },
} satisfies Meta<typeof DatabaseIconGroupActions>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Reader: Story = {
  args: { workspace: { ...workspace, claim: "user" } },
};
